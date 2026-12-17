export const LIVING_CYCLES_PARKOUR_CS = `using RWCustom;
using UnityEngine;

namespace LivingCycles
{
    public enum JumpEvaluation
    {
        Walkable,
        NormalJump,
        PounceJump,
        WallJump,
        Unreachable
    }

    public static class ParkourSolver
    {
        public static JumpEvaluation EvaluateGapOrLedge(Player p, Vector2 targetPos)
        {
            Room room = p.room;
            if (room == null) return JumpEvaluation.Walkable;

            Vector2 start = p.mainBodyChunk.pos;
            float dx = targetPos.x - start.x;
            float dy = targetPos.y - start.y;
            float dir = Mathf.Sign(dx);
            if (Mathf.Abs(dx) < 22f && Mathf.Abs(dy) < 22f) return JumpEvaluation.Walkable;

            float speedFactor = p.slugcatStats?.runspeedFac ?? 1f;

            // 1. Check if walking forward stays over solid floor
            IntVector2 aheadTile = room.GetTilePosition(start + new Vector2(dir * 26f, -22f));
            bool floorAhead = room.GetTile(aheadTile).Solid || room.GetTile(aheadTile).Terrain == Room.Tile.TerrainType.Slope;

            if (floorAhead && dy < 24f && Mathf.Abs(dx) < 120f)
            {
                return JumpEvaluation.Walkable;
            }

            // 2. Simulate Normal Jump arc
            Vector2 normalVel = new Vector2(dir * (5.2f * speedFactor), 8.6f);
            if (SimulateArc(room, start, normalVel, targetPos, 38))
            {
                return JumpEvaluation.NormalJump;
            }

            // 3. Simulate Pounce (Crouch + Charge + Jump) arc for wide pits
            Vector2 pounceVel = new Vector2(dir * (10.4f * speedFactor), 9.4f);
            if (SimulateArc(room, start, pounceVel, targetPos, 46))
            {
                return JumpEvaluation.PounceJump;
            }

            // 4. Check if vertical wall exists nearby for Wall-Jump climbing
            if (dy > 38f && HasWallForWallJump(room, start, dir))
            {
                return JumpEvaluation.WallJump;
            }

            return JumpEvaluation.Unreachable;
        }

        public static bool SimulateArc(Room room, Vector2 start, Vector2 initialVel, Vector2 targetPos, int maxTicks)
        {
            Vector2 pos = start;
            Vector2 vel = initialVel;
            float gravity = room.gravity * 0.9f;

            for (int t = 0; t < maxTicks; t++)
            {
                pos += vel;
                vel.x *= 0.985f;
                vel.y -= gravity;

                if (pos.y < 0f) return false;

                IntVector2 tilePos = room.GetTilePosition(pos);
                Room.Tile tile = room.GetTile(tilePos);

                // Mid-air pole grab is a valid safe landing in Rain World
                if (tile.verticalBeam || tile.horizontalBeam)
                {
                    return true;
                }

                // Ceiling or wall collision mid-arc
                if (tile.Solid)
                {
                    // Landing on top surface near target height
                    if (vel.y <= 0f && Mathf.Abs(pos.x - targetPos.x) < 110f)
                        return true;
                    return false;
                }

                if (Vector2.Distance(pos, targetPos) < 28f)
                {
                    return true;
                }

                // Check tile directly below current arc position
                Room.Tile below = room.GetTile(new IntVector2(tilePos.x, tilePos.y - 1));
                if (t > 6 && vel.y < 0f && (below.Solid || below.Terrain == Room.Tile.TerrainType.Slope))
                {
                    if (pos.x * Mathf.Sign(initialVel.x) >= start.x * Mathf.Sign(initialVel.x) + 30f)
                        return true;
                }
            }

            return false;
        }

        public static bool HasWallForWallJump(Room room, Vector2 origin, float preferDir)
        {
            IntVector2 baseTile = room.GetTilePosition(origin);
            for (int offset = 1; offset <= 3; offset++)
            {
                if (room.GetTile(baseTile.x + (int)(preferDir * offset), baseTile.y + 1).Solid)
                    return true;
                if (room.GetTile(baseTile.x - (int)(preferDir * offset), baseTile.y + 1).Solid)
                    return true;
            }
            return false;
        }
    }
}
`;

export const LIVING_CYCLES_BRAIN_CS = `using System.Collections.Generic;
using RWCustom;
using UnityEngine;

namespace LivingCycles
{
    public enum BrainGoal
    {
        IdleOrSocial,
        ForageFood,
        CombatOrFlee,
        EscapeRain,
        FollowCoopLeader,
        RescueTeammate
    }

    public static class WandererBrainRegistry
    {
        private static readonly Dictionary<Player, WandererBrain> Brains = new Dictionary<Player, WandererBrain>();

        public static void Attach(Player player, WandererProfile profile, bool isCoopSlot)
        {
            if (player == null || Brains.ContainsKey(player)) return;
            Brains[player] = new WandererBrain(profile, isCoopSlot);
        }

        public static bool TryGetBrain(Player player, out WandererBrain brain)
        {
            if (player != null && Brains.TryGetValue(player, out brain)) return true;
            brain = null;
            return false;
        }

        public static void Clear() => Brains.Clear();
    }

    public class WandererBrain
    {
        public readonly WandererProfile Profile;
        public readonly bool IsCoopSlot;

        public BrainGoal CurrentGoal { get; private set; } = BrainGoal.IdleOrSocial;
        public Vector2? PointingTarget { get; private set; }
        public string ActiveGestureLabel { get; private set; } = string.Empty;

        private int _pounceChargeTicks;
        private int _stuckTicks;
        private Vector2 _lastAnchorPos;
        private int _jumpCooldown;
        private int _throwCooldown;
        private int _gestureTimer;
        private int _speechCooldown;
        private Player.InputPackage _nextInput;

        public WandererBrain(WandererProfile profile, bool isCoopSlot)
        {
            Profile = profile;
            IsCoopSlot = isCoopSlot;
        }

        public void PrePlayerUpdate(Player p)
        {
            if (p.dead || p.room == null) return;

            _nextInput = new Player.InputPackage(false, Options.ControlSetup.Preset.None, 0, 0, false, false, false, false, false);
            if (_jumpCooldown > 0) _jumpCooldown--;
            if (_throwCooldown > 0) _throwCooldown--;
            if (_gestureTimer > 0) _gestureTimer--;
            if (_speechCooldown > 0) _speechCooldown--;

            Vector2 pos = p.mainBodyChunk.pos;
            if (Vector2.Distance(pos, _lastAnchorPos) < 14f)
                _stuckTicks++;
            else
            {
                _stuckTicks = 0;
                _lastAnchorPos = pos;
            }

            DecideGoalAndAct(p);
            p.input[0] = _nextInput;
        }

        public void PostPlayerUpdate(Player p)
        {
            if (p.dead || p.room == null) return;
            if (Plugin.Options == null || Plugin.Options.EnablePawGestures.Value)
            {
                ApplyPawGestureVisuals(p);
            }
        }

        private void DecideGoalAndAct(Player p)
        {
            Room room = p.room;
            World world = room.world;
            PointingTarget = null;
            ActiveGestureLabel = string.Empty;

            // 1. Rain Panic: seek nearest shelter before cycle ends
            if (world?.rainCycle != null && world.rainCycle.TimeUntilRain < 75 * 40)
            {
                CurrentGoal = BrainGoal.EscapeRain;
                if (room.abstractRoom.shelter)
                {
                    MoveToward(p, room.MiddleOfTile(12, 12));
                    _nextInput.y = -1; // Curl up / rest in shelter
                    return;
                }

                Vector2? shelterExit = FindExitTowardShelter(room);
                if (shelterExit.HasValue)
                {
                    MoveToward(p, shelterExit.Value);
                    return;
                }
            }

            // 2. Co-op Teammate Rescue
            if (IsCoopSlot && (Plugin.Options?.BotRescuePriority.Value ?? true))
            {
                Creature captor = FindCaptorGrabbingHuman(room);
                if (captor != null)
                {
                    CurrentGoal = BrainGoal.RescueTeammate;
                    EngageTarget(p, captor);
                    return;
                }
            }

            // 3. Threat Detection (Predators & Hostile Players)
            Creature threat = FindNearestThreat(p, out float threatDist);
            if (threat != null && threatDist < 420f)
            {
                CurrentGoal = BrainGoal.CombatOrFlee;
                PointingTarget = threat.mainBodyChunk.pos;
                ActiveGestureLabel = "!";

                if (_speechCooldown == 0)
                {
                    room.PlaySound(SoundID.Slugcat_Squeak, p.mainBodyChunk, false, 0.7f, 1.15f);
                    _speechCooldown = 140;
                }

                bool shouldFlee = threat is Vulture || threat.Template.type == CreatureTemplate.Type.RedLizard ||
                                  Profile.Temperament == Temperament.Cautious;

                if (shouldFlee)
                {
                    Vector2 escapePos = p.mainBodyChunk.pos + (p.mainBodyChunk.pos - threat.mainBodyChunk.pos).normalized * 180f;
                    MoveToward(p, escapePos);
                    TryTriggerCampaignEscapeAbility(p, threat);
                }
                else
                {
                    EngageTarget(p, threat);
                }
                return;
            }

            // 4. Diet-Aware Foraging until foodToHibernate is met
            int neededFood = p.slugcatStats?.foodToHibernate ?? 4;
            if (p.FoodInStomach < neededFood)
            {
                PhysicalObject food = FindEdibleItemForDiet(p);
                if (food != null)
                {
                    CurrentGoal = BrainGoal.ForageFood;
                    MoveToward(p, food.firstChunk.pos);
                    if (Vector2.Distance(p.mainBodyChunk.pos, food.firstChunk.pos) < 38f)
                    {
                        _nextInput.pckp = true;
                    }
                    return;
                }
            }

            // 5. Co-op Follow Leader
            if (IsCoopSlot)
            {
                Player leader = FindNearestHumanPlayer(p);
                if (leader != null && Vector2.Distance(p.mainBodyChunk.pos, leader.mainBodyChunk.pos) > 130f)
                {
                    CurrentGoal = BrainGoal.FollowCoopLeader;
                    MoveToward(p, leader.mainBodyChunk.pos);
                    return;
                }
            }

            // 6. Social & Two-way Gesture Reaction with Human Players
            CurrentGoal = BrainGoal.IdleOrSocial;
            HandleSocialWithPlayers(p);
        }

        private void EngageTarget(Player p, Creature target)
        {
            Vector2 targetPos = target.mainBodyChunk.pos;
            float dist = Vector2.Distance(p.mainBodyChunk.pos, targetPos);
            int dir = targetPos.x >= p.mainBodyChunk.pos.x ? 1 : -1;

            bool hasRock = HasItemType<Rock>(p, out int rockHand);
            bool hasSpear = HasItemType<Spear>(p, out int spearHand);

            // Spearmaster generates tail needle when unarmed
            if (!hasSpear && p.slugcatStats?.name.value == "Spear")
            {
                _nextInput.pckp = true;
            }

            // Rock -> Spear pro combo against armored lizards
            if (dist < 320f && _throwCooldown == 0 && (hasRock || hasSpear))
            {
                _nextInput.x = dir;
                _nextInput.thrw = true;
                _throwCooldown = 28;
                return;
            }

            if (dist > 140f)
                MoveToward(p, targetPos);
            else
                MoveToward(p, p.mainBodyChunk.pos - new Vector2(dir * 90f, 0f));

            TryTriggerCampaignCombatAbility(p, target);
        }

        private void MoveToward(Player p, Vector2 targetPos)
        {
            Vector2 pos = p.mainBodyChunk.pos;
            int dirX = targetPos.x > pos.x + 10f ? 1 : targetPos.x < pos.x - 10f ? -1 : 0;
            _nextInput.x = dirX;

            if (targetPos.y > pos.y + 24f)
            {
                _nextInput.y = 1;
            }

            // Anti-stuck reflex: wall kick or emergency horizontal spear ladder
            if (_stuckTicks > 55)
            {
                _nextInput.jmp = _jumpCooldown == 0;
                _nextInput.x = dirX != 0 ? -dirX : 1;
                if (HasItemType<Spear>(p, out _) && _stuckTicks > 110 && _throwCooldown == 0)
                {
                    _nextInput.thrw = true;
                    _throwCooldown = 40;
                }
                if (_stuckTicks > 130) _stuckTicks = 0;
                _jumpCooldown = 14;
                return;
            }

            JumpEvaluation eval = ParkourSolver.EvaluateGapOrLedge(p, targetPos);
            if (eval == JumpEvaluation.PounceJump)
            {
                _pounceChargeTicks++;
                _nextInput.y = -1;
                if (_pounceChargeTicks > 10 && _jumpCooldown == 0)
                {
                    _nextInput.jmp = true;
                    _pounceChargeTicks = 0;
                    _jumpCooldown = 20;
                }
            }
            else if (eval == JumpEvaluation.NormalJump || eval == JumpEvaluation.WallJump)
            {
                if (_jumpCooldown == 0)
                {
                    _nextInput.jmp = true;
                    _jumpCooldown = 14;
                }
                // Wall-jump flip when touching vertical wall
                if (p.bodyChunks[0].contactPoint.x != 0)
                {
                    _nextInput.x = -p.bodyChunks[0].contactPoint.x;
                    _nextInput.jmp = true;
                }
            }
        }

        private void TryTriggerCampaignEscapeAbility(Player p, Creature threat)
        {
            string slug = p.slugcatStats?.name.value ?? "";
            if (slug == "Artificer" && _jumpCooldown == 0)
            {
                _nextInput.jmp = true;
                _nextInput.pckp = true; // PyroJump concussion blast
                _jumpCooldown = 45;
            }
            else if (slug == "Saint" && p.tongue != null && p.tongue.mode == Player.Tongue.Mode.Retracted)
            {
                _nextInput.jmp = true;
            }
        }

        private void TryTriggerCampaignCombatAbility(Player p, Creature target)
        {
            string slug = p.slugcatStats?.name.value ?? "";
            if (slug == "Gourmand" && p.mainBodyChunk.pos.y > target.mainBodyChunk.pos.y + 45f)
            {
                _nextInput.y = -1; // Body slam downward
            }
        }

        private void HandleSocialWithPlayers(Player p)
        {
            Player human = FindNearestHumanPlayer(p);
            if (human == null) return;

            float dist = Vector2.Distance(p.mainBodyChunk.pos, human.mainBodyChunk.pos);
            int pNum = human.playerState?.playerNumber ?? 0;
            float trust = IsCoopSlot ? 1f : Profile.GetTrust(pNum);

            if (dist < 260f)
            {
                PointingTarget = human.mainBodyChunk.pos;
                if (trust < -0.25f)
                {
                    ActiveGestureLabel = "Ворожий";
                    MoveToward(p, p.mainBodyChunk.pos + (p.mainBodyChunk.pos - human.mainBodyChunk.pos).normalized * 120f);
                }
                else if (trust >= 0.2f || IsCoopSlot)
                {
                    ActiveGestureLabel = "Дружній";
                    // Friendly crouch-bob when meeting
                    if (_gestureTimer == 0 && dist < 110f)
                    {
                        _nextInput.y = -1;
                        _gestureTimer = 90;
                    }
                    // Respond to human pointing/crouching toward an item or predator
                    if (human.input[0].y < 0 && human.input[0].mp)
                    {
                        Vector2 lookTarget = human.mainBodyChunk.pos + new Vector2(human.ThrowDirection * 180f, 0f);
                        MoveToward(p, lookTarget);
                    }
                }
            }
        }

        private void ApplyPawGestureVisuals(Player p)
        {
            if (!PointingTarget.HasValue || !(p.graphicsModule is PlayerGraphics pg)) return;

            pg.LookAtPoint(PointingTarget.Value, 10f);
            if (pg.hands != null && pg.hands.Length > 0)
            {
                pg.hands[0].reachingForObject = true;
                pg.hands[0].absoluteHuntPos = PointingTarget.Value;
            }
        }

        private Creature FindNearestThreat(Player p, out float bestDist)
        {
            bestDist = float.MaxValue;
            Creature best = null;
            if (p.room == null) return null;

            foreach (AbstractCreature abs in p.room.abstractRoom.creatures)
            {
                if (abs.realizedCreature == null || abs.realizedCreature == p || abs.realizedCreature.dead) continue;

                Creature c = abs.realizedCreature;
                bool hostilePlayer = c is Player other && !other.isNPC &&
                                     !IsCoopSlot && Profile.GetTrust(other.playerState?.playerNumber ?? 0) < -0.45f;

                bool predator = c is Lizard || c is Vulture || c is BigSpider || c is DropBug || c is MirosBird;
                if (!predator && !hostilePlayer) continue;

                float d = Vector2.Distance(p.mainBodyChunk.pos, c.mainBodyChunk.pos);
                if (d < bestDist)
                {
                    bestDist = d;
                    best = c;
                }
            }
            return best;
        }

        private Creature FindCaptorGrabbingHuman(Room room)
        {
            foreach (AbstractCreature pAbs in room.game.Players)
            {
                if (pAbs.realizedCreature is Player human && !human.isNPC && human.grabbedBy.Count > 0)
                {
                    return human.grabbedBy[0].grabber;
                }
            }
            return null;
        }

        private PhysicalObject FindEdibleItemForDiet(Player p)
        {
            PhysicalObject best = null;
            float bestDist = float.MaxValue;

            foreach (PhysicalObject obj in p.room.physicalObjects[0])
            {
                if (obj is IPlayerEdible edible && edible.Edible)
                {
                    // Verify actual nourishment for this campaign's SlugcatStats
                    int nourishment = SlugcatStats.NourishmentOfObjectEaten(p.slugcatStats.name, edible);
                    if (nourishment <= 0) continue;

                    float d = Vector2.Distance(p.mainBodyChunk.pos, obj.firstChunk.pos);
                    if (d < bestDist)
                    {
                        bestDist = d;
                        best = obj;
                    }
                }
            }
            return best;
        }

        private Player FindNearestHumanPlayer(Player p)
        {
            Player best = null;
            float bestDist = float.MaxValue;
            foreach (AbstractCreature abs in p.room.game.Players)
            {
                if (abs.realizedCreature is Player human && !human.isNPC && human.room == p.room)
                {
                    float d = Vector2.Distance(p.mainBodyChunk.pos, human.mainBodyChunk.pos);
                    if (d < bestDist)
                    {
                        bestDist = d;
                        best = human;
                    }
                }
            }
            return best;
        }

        private Vector2? FindExitTowardShelter(Room room)
        {
            for (int i = 0; i < room.shortcuts.Length; i++)
            {
                if (room.shortcuts[i].shortCutType == ShortcutData.Type.RoomExit)
                {
                    return room.MiddleOfTile(room.shortcuts[i].StartTile);
                }
            }
            return null;
        }

        private bool HasItemType<T>(Player p, out int handIndex) where T : PhysicalObject
        {
            for (int i = 0; i < p.grasps.Length; i++)
            {
                if (p.grasps[i]?.grabbed is T)
                {
                    handIndex = i;
                    return true;
                }
            }
            handIndex = -1;
            return false;
        }
    }
}
`;

export const LIVING_CYCLES_COOP_CS = `using System.Collections.Generic;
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
`;

export const LIVING_CYCLES_HUD_CS = `using System.Collections.Generic;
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
`;
