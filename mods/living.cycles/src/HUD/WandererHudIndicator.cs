using System.Collections.Generic;
using HUD;
using UnityEngine;

namespace LivingCycles
{
    public class WandererHudIndicator : HudPart
    {
        private readonly Dictionary<Player, FLabel> _labels = new Dictionary<Player, FLabel>();

        public WandererHudIndicator(global::HUD.HUD hud) : base(hud)
        {
        }

        public override void Update()
        {
            base.Update();
            Room activeRoom = GetActiveRoom();
            if (activeRoom == null) return;

            foreach (AbstractCreature abs in activeRoom.abstractRoom.creatures)
            {
                if (abs.realizedCreature is Player other &&
                    WandererBrainRegistry.TryGetBrain(other, out WandererBrain brain))
                {
                    if (!_labels.TryGetValue(other, out FLabel label))
                    {
                        label = new FLabel(RWCustom.Custom.GetFont(), "");
                        hud.fContainers[1].AddChild(label);
                        _labels[other] = label;
                    }

                    string campaignTag = brain.Profile.CampaignId;
                    string gesture = string.IsNullOrEmpty(brain.ActiveGestureLabel) ? "" : $" [{brain.ActiveGestureLabel}]";
                    label.text = $"{campaignTag} · K{brain.Profile.Karma}{gesture}";
                    label.isVisible = !other.dead && other.room == activeRoom;
                }
            }
        }

        public override void Draw(float timeStacker)
        {
            base.Draw(timeStacker);
            Room activeRoom = GetActiveRoom();
            if (activeRoom == null || activeRoom.game.cameras.Length == 0) return;
            Vector2 camPos = activeRoom.game.cameras[0].pos;

            foreach (KeyValuePair<Player, FLabel> kv in _labels)
            {
                Player p = kv.Key;
                FLabel label = kv.Value;
                if (p == null || p.dead || p.room != activeRoom)
                {
                    label.isVisible = false;
                    continue;
                }

                Vector2 drawPos = Vector2.Lerp(p.mainBodyChunk.lastPos, p.mainBodyChunk.pos, timeStacker) - camPos;
                label.SetPosition(drawPos.x, drawPos.y + 38f);
                label.color = new Color(0.45f, 0.9f, 0.98f, 0.88f);
            }
        }

        private Room GetActiveRoom()
        {
            if (hud.owner is Creature creature && creature.room != null)
            {
                return creature.room;
            }
            return hud.rainWorld?.processManager?.currentMainLoop is RainWorldGame game && game.cameras.Length > 0
                ? game.cameras[0].room
                : null;
        }

        public override void ClearSprites()
        {
            base.ClearSprites();
            foreach (FLabel label in _labels.Values)
            {
                label.RemoveFromContainer();
            }
            _labels.Clear();
        }
    }
}
