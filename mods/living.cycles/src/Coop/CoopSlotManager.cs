using System.Collections.Generic;
using UnityEngine;

namespace LivingCycles
{
    public class CoopSlotManager
    {
        private readonly List<int> _botPlayerIndices = new List<int>();
        private int _catchupCooldown;

        public void SetupSessionSlots(RainWorldGame game)
        {
            _botPlayerIndices.Clear();
            if (Plugin.Options == null || !Plugin.Options.CoopSlotsEnabled) return;

            string[] slotSettings =
            {
                Plugin.Options.Slot2Mode.Value,
                Plugin.Options.Slot3Mode.Value,
                Plugin.Options.Slot4Mode.Value
            };

            for (int s = 0; s < slotSettings.Length; s++)
            {
                int playerIndex = s + 1;
                string mode = slotSettings[s];
                if (mode == "Disabled") continue;

                // Do not overwrite an existing human co-op player
                if (game.Players.Count > playerIndex) continue;

                string campaignId = ResolveSlotCampaignId(mode, game);
                SlugcatStats.Name slugName = new SlugcatStats.Name(campaignId, false);
                AbstractRoom startRoom = game.Players[0].Room;

                AbstractCreature botAbs = new AbstractCreature(
                    game.world,
                    StaticWorld.GetCreatureTemplate(CreatureTemplate.Type.Slugcat),
                    null,
                    game.Players[0].pos,
                    game.GetNewID()
                );

                botAbs.state = new PlayerState(botAbs, playerIndex, slugName, false);
                startRoom.AddEntity(botAbs);
                game.Players.Add(botAbs);
                _botPlayerIndices.Add(playerIndex);

                WandererProfile slotProfile = new WandererProfile
                {
                    Id = $"coop_slot_{playerIndex}",
                    CampaignId = campaignId,
                    Temperament = Temperament.Wary,
                    Karma = game.GetStorySession?.saveState?.deathPersistentSaveData?.karma ?? 2,
                    IsAlive = true
                };

                if (botAbs.realizedCreature is Player botPlayer)
                {
                    botPlayer.isNPC = true;
                    WandererBrainRegistry.Attach(botPlayer, slotProfile, isCoopSlot: true);
                }
            }
        }

        public void Update(RainWorldGame game)
        {
            if (_botPlayerIndices.Count == 0 || game.Players.Count == 0) return;

            AbstractCreature leader = game.Players[0];
            if (_catchupCooldown > 0) _catchupCooldown--;

            foreach (int idx in _botPlayerIndices)
            {
                if (idx >= game.Players.Count) continue;
                AbstractCreature botAbs = game.Players[idx];

                if (botAbs.realizedCreature is Player botPlayer)
                {
                    botPlayer.isNPC = true;
                    if (!WandererBrainRegistry.TryGetBrain(botPlayer, out _))
                    {
                        WandererBrainRegistry.Attach(botPlayer, new WandererProfile
                        {
                            Id = $"coop_slot_{idx}",
                            CampaignId = (botAbs.state as PlayerState)?.slugcatCharacter.value ?? "White",
                            Temperament = Temperament.Wary,
                            IsAlive = true
                        }, isCoopSlot: true);
                    }
                }

                // Shortcut Catchup if a co-op bot fell behind into another room
                if (_catchupCooldown == 0 && (Plugin.Options?.AllowBotShortcutCatchup.Value ?? true))
                {
                    if (botAbs.Room != leader.Room && leader.Room.realizedRoom != null && botAbs.state.alive)
                    {
                        botAbs.Move(leader.pos);
                        _catchupCooldown = 160;
                    }
                }
            }
        }

        private string ResolveSlotCampaignId(string mode, RainWorldGame game)
        {
            if (mode.StartsWith("Bot:"))
            {
                return mode.Substring(4);
            }

            if (CampaignCatalog.AllCampaigns.Count > 0)
            {
                int pick = Random.Range(0, CampaignCatalog.AllCampaigns.Count);
                return CampaignCatalog.AllCampaigns[pick].Id;
            }

            return game.StoryCharacter?.value ?? "White";
        }
    }
}
