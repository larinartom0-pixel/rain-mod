using System;
using BepInEx;
using UnityEngine;

namespace LivingCycles
{
    [BepInPlugin("living.cycles", "Living Cycles", "0.1.0")]
    public class Plugin : BaseUnityPlugin
    {
        public static Plugin Instance { get; private set; }
        public static RemixOptions Options { get; private set; }
        public static WorldRosterManager Roster { get; private set; }
        public static CoopSlotManager CoopSlots { get; private set; }

        private bool _initialized;

        public void OnEnable()
        {
            Instance = this;
            On.RainWorld.OnModsInit += RainWorld_OnModsInit;
            On.RainWorldGame.ctor += RainWorldGame_ctor;
            On.RainWorldGame.Update += RainWorldGame_Update;
            On.World.LoadWorld += World_LoadWorld;
            On.Room.Loaded += Room_Loaded;
            On.Player.Update += Player_Update;
            On.Player.Die += Player_Die;
            On.Creature.Violence += Creature_Violence;
            On.SaveState.SessionEnded += SaveState_SessionEnded;
            On.HUD.HUD.Update += HUD_Update;
        }

        public void OnDisable()
        {
            On.RainWorld.OnModsInit -= RainWorld_OnModsInit;
            On.RainWorldGame.ctor -= RainWorldGame_ctor;
            On.RainWorldGame.Update -= RainWorldGame_Update;
            On.World.LoadWorld -= World_LoadWorld;
            On.Room.Loaded -= Room_Loaded;
            On.Player.Update -= Player_Update;
            On.Player.Die -= Player_Die;
            On.Creature.Violence -= Creature_Violence;
            On.SaveState.SessionEnded -= SaveState_SessionEnded;
            On.HUD.HUD.Update -= HUD_Update;
        }

        private void RainWorld_OnModsInit(On.RainWorld.orig_OnModsInit orig, RainWorld self)
        {
            orig(self);
            if (_initialized) return;
            _initialized = true;

            try
            {
                CampaignCatalog.Refresh();
                Options = new RemixOptions();
                MachineConnector.SetRegisteredOI("living.cycles", Options);
                Roster = new WorldRosterManager();
                CoopSlots = new CoopSlotManager();

                Futile.atlasManager.LoadImage("sprites/karma_halo_atlas");
                Futile.atlasManager.LoadImage("sprites/paw_alert_glyph");
                Futile.atlasManager.LoadImage("sprites/wanderer_emblem");

                Logger.LogInfo($"Living Cycles initialized. Discovered {CampaignCatalog.AllCampaigns.Count} campaigns.");
            }
            catch (Exception ex)
            {
                Logger.LogError($"Living Cycles init error: {ex}");
            }
        }

        private static bool IsSupportedWorldMode(RainWorldGame game)
        {
            if (game == null) return false;
            return game.IsStorySession || (game.IsArenaSession && game.rainWorld != null && game.rainWorld.safariMode);
        }

        private void RainWorldGame_ctor(On.RainWorldGame.orig_ctor orig, RainWorldGame self, ProcessManager manager)
        {
            orig(self, manager);
            if (IsSupportedWorldMode(self) && Roster != null && CoopSlots != null)
            {
                int saveSlot = self.rainWorld?.options?.saveSlot ?? 0;
                Roster.LoadOrCreateRoster(saveSlot, self);
                if (self.IsStorySession)
                {
                    CoopSlots.SetupSessionSlots(self);
                }
            }
        }

        private void RainWorldGame_Update(On.RainWorldGame.orig_Update orig, RainWorldGame self)
        {
            orig(self);
            if (self.IsStorySession && !self.GamePaused)
            {
                CoopSlots?.Update(self);
            }
        }

        private void World_LoadWorld(On.World.orig_LoadWorld orig, World self, SlugcatStats.Name slugcatNumber, System.Collections.Generic.List<AbstractRoom> abstractRoomsList, int[] swarmRooms, int[] shelters, int[] gates)
        {
            orig(self, slugcatNumber, abstractRoomsList, swarmRooms, shelters, gates);
            if (IsSupportedWorldMode(self.game) && Options != null && Options.WorldModeEnabled)
            {
                bool safariShowcase = self.game.IsArenaSession && (self.game.rainWorld?.safariMode ?? false);
                Roster?.PopulateRegionWanderers(self, safariShowcase);
            }
        }

        private void Room_Loaded(On.Room.orig_Loaded orig, Room self)
        {
            orig(self);
            if (IsSupportedWorldMode(self.game) && Options != null && Options.WorldModeEnabled)
            {
                Roster?.EnsureRoomWanderersRealized(self);
            }
        }

        private void Player_Update(On.Player.orig_Update orig, Player self, bool eu)
        {
            if (WandererBrainRegistry.TryGetBrain(self, out WandererBrain brain))
            {
                brain.PrePlayerUpdate(self);
            }

            orig(self, eu);

            if (WandererBrainRegistry.TryGetBrain(self, out WandererBrain postBrain))
            {
                postBrain.PostPlayerUpdate(self);
            }
        }

        private void Player_Die(On.Player.orig_Die orig, Player self)
        {
            bool wasAlive = !self.dead;
            orig(self);
            if (wasAlive && self.dead && self.abstractCreature != null)
            {
                Roster?.HandleWandererDeath(self);
            }
        }

        private void Creature_Violence(
            On.Creature.orig_Violence orig,
            Creature self,
            BodyChunk source,
            Vector2? directionAndMomentum,
            BodyChunk hitChunk,
            PhysicalObject.Appendage.Pos hitAppendage,
            Creature.DamageType type,
            float damage,
            float stunBonus)
        {
            orig(self, source, directionAndMomentum, hitChunk, hitAppendage, type, damage, stunBonus);

            if (self is Player targetPlayer && source?.owner is Player attackerPlayer && !attackerPlayer.isNPC)
            {
                Roster?.RegisterPlayerAggression(targetPlayer, attackerPlayer, damage);
            }
        }

        private void SaveState_SessionEnded(On.SaveState.orig_SessionEnded orig, SaveState self, RainWorldGame game, bool survived, bool newMalnourished)
        {
            orig(self, game, survived, newMalnourished);
            if (game != null && game.IsStorySession && Roster != null)
            {
                Roster.SimulateCycleEnd(game, survived);
            }
        }

        private void HUD_Update(On.HUD.HUD.orig_Update orig, global::HUD.HUD self)
        {
            orig(self);
            if (Options != null && Options.ShowKarmaIndicators.Value &&
                self.parts != null && !self.parts.Exists(part => part is WandererHudIndicator))
            {
                self.AddPart(new WandererHudIndicator(self));
            }
        }
    }
}
