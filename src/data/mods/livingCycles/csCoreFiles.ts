export const LIVING_CYCLES_PLUGIN_CS = `using System;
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
`;

export const LIVING_CYCLES_REMIX_CS = `using System.Collections.Generic;
using Menu.Remix.MixedUI;
using UnityEngine;

namespace LivingCycles
{
    public class RemixOptions : OptionInterface
    {
        public readonly Configurable<string> OperationMode;
        public readonly Configurable<int> WandererCount;
        public readonly Configurable<bool> PermadeathOnZeroKarma;
        public readonly Configurable<bool> ShowKarmaIndicators;
        public readonly Configurable<bool> EnablePawGestures;
        public readonly Configurable<bool> AllowBotShortcutCatchup;
        public readonly Configurable<bool> BotRescuePriority;

        public readonly Configurable<string> Slot2Mode;
        public readonly Configurable<string> Slot3Mode;
        public readonly Configurable<string> Slot4Mode;

        public readonly Dictionary<string, Configurable<bool>> EnabledCampaigns = new Dictionary<string, Configurable<bool>>();

        public bool WorldModeEnabled => OperationMode.Value == "Both" || OperationMode.Value == "WorldOnly";
        public bool CoopSlotsEnabled => OperationMode.Value == "Both" || OperationMode.Value == "CoopOnly";

        public RemixOptions()
        {
            OperationMode = config.Bind("OperationMode", "Both");
            WandererCount = config.Bind("WandererCount", 9, new ConfigAcceptableRange<int>(1, 12));
            PermadeathOnZeroKarma = config.Bind("PermadeathOnZeroKarma", false);
            ShowKarmaIndicators = config.Bind("ShowKarmaIndicators", true);
            EnablePawGestures = config.Bind("EnablePawGestures", true);
            AllowBotShortcutCatchup = config.Bind("AllowBotShortcutCatchup", true);
            BotRescuePriority = config.Bind("BotRescuePriority", true);

            Slot2Mode = config.Bind("Slot2Mode", "BotAuto");
            Slot3Mode = config.Bind("Slot3Mode", "Disabled");
            Slot4Mode = config.Bind("Slot4Mode", "Disabled");

            foreach (CampaignInfo info in CampaignCatalog.AllCampaigns)
            {
                EnabledCampaigns[info.Id] = config.Bind($"Campaign_{info.Id}", info.DefaultEnabled);
            }
        }

        public bool IsCampaignAllowed(string id)
        {
            return EnabledCampaigns.TryGetValue(id, out Configurable<bool> cfg) ? cfg.Value : true;
        }

        public override void Initialize()
        {
            base.Initialize();

            OpTab generalTab = new OpTab(this, "Загальні");
            OpTab campaignsTab = new OpTab(this, "Кампанії");
            OpTab coopTab = new OpTab(this, "Кооп-слоти");
            Tabs = new[] { generalTab, campaignsTab, coopTab };

            // Tab 1: General
            generalTab.AddItems(
                new OpLabel(20f, 550f, "Living Cycles (Живі цикли) — Загальні налаштування", true),
                new OpLabel(20f, 505f, "Режим роботи мода:"),
                new OpComboBox(OperationMode, new Vector2(200f, 500f), 220f, new List<ListItem>
                {
                    new ListItem("Both", "Обидва (Світ + Кооп-слоти)"),
                    new ListItem("WorldOnly", "Тільки мандрівники у світі"),
                    new ListItem("CoopOnly", "Тільки Кооп-напарники (1-4)"),
                }),
                new OpSlider(WandererCount, new Vector2(20f, 445f), 220),
                new OpLabel(255f, 450f, "Кількість слізнекотів у світі (8-10 рекомендовано)"),
                new OpCheckBox(PermadeathOnZeroKarma, new Vector2(20f, 395f)),
                new OpLabel(55f, 397f, "Перманентна смерть на кармі 1 (заміна новим мандрівником)"),
                new OpCheckBox(ShowKarmaIndicators, new Vector2(20f, 355f)),
                new OpLabel(55f, 357f, "Показувати індикатор карми та кампанії над слізнекотами"),
                new OpCheckBox(EnablePawGestures, new Vector2(20f, 315f)),
                new OpLabel(55f, 317f, "Увімкнути рухи лапою та реакцію на жести гравця")
            );

            // Tab 2: Dynamic Campaign Discovery (Vanilla + Downpour + Modded)
            campaignsTab.AddItems(
                new OpLabel(20f, 550f, "Дозволені кампанії (ванильні, Downpour та модові)", true)
            );
            OpScrollBox scroll = new OpScrollBox(new Vector2(20f, 40f), new Vector2(540f, 490f), Mathf.Max(490f, CampaignCatalog.AllCampaigns.Count * 34f + 20f));
            campaignsTab.AddItems(scroll);

            float y = scroll.contentSize - 36f;
            foreach (CampaignInfo info in CampaignCatalog.AllCampaigns)
            {
                if (EnabledCampaigns.TryGetValue(info.Id, out Configurable<bool> cfg))
                {
                    scroll.AddItems(
                        new OpCheckBox(cfg, new Vector2(12f, y)),
                        new OpLabel(46f, y + 2f, $"{info.DisplayName} [{info.SourceTag}] — {info.DefaultTemperament}")
                    );
                    y -= 32f;
                }
            }

            // Tab 3: Co-op Slots (up to 4 players)
            List<ListItem> slotItems = new List<ListItem>
            {
                new ListItem("Disabled", "Вимкнено / Живий гравець"),
                new ListItem("BotAuto", "AI-Напарник (випадкова кампанія)"),
            };
            foreach (CampaignInfo info in CampaignCatalog.AllCampaigns)
            {
                slotItems.Add(new ListItem($"Bot:{info.Id}", $"AI: {info.DisplayName}"));
            }

            coopTab.AddItems(
                new OpLabel(20f, 550f, "Кооп-слоти Jolly Co-op (до 4 гравців)", true),
                new OpLabel(20f, 505f, "Слот 2:"),
                new OpComboBox(Slot2Mode, new Vector2(110f, 500f), 260f, slotItems),
                new OpLabel(20f, 455f, "Слот 3:"),
                new OpComboBox(Slot3Mode, new Vector2(110f, 450f), 260f, slotItems),
                new OpLabel(20f, 405f, "Слот 4:"),
                new OpComboBox(Slot4Mode, new Vector2(110f, 400f), 260f, slotItems),
                new OpCheckBox(AllowBotShortcutCatchup, new Vector2(20f, 345f)),
                new OpLabel(55f, 347f, "Підтягувати ботів через труби, якщо відстали на 2+ кімнати"),
                new OpCheckBox(BotRescuePriority, new Vector2(20f, 305f)),
                new OpLabel(55f, 307f, "Пріоритет порятунку живих гравців від хижаків")
            );
        }
    }
}
`;

export const LIVING_CYCLES_CATALOG_CS = `using System.Collections.Generic;

namespace LivingCycles
{
    public enum Temperament
    {
        Cautious,
        Wary,
        Aggressive
    }

    public class CampaignInfo
    {
        public string Id;
        public string DisplayName;
        public string SourceTag;
        public Temperament DefaultTemperament;
        public bool DefaultEnabled;
        public SlugcatStats.Name SlugName;
    }

    public static class CampaignCatalog
    {
        public static readonly List<CampaignInfo> AllCampaigns = new List<CampaignInfo>();

        private static readonly HashSet<string> ExcludedInternalIds = new HashSet<string>
        {
            "Night",
            "Slugpup"
        };

        public static void Refresh()
        {
            AllCampaigns.Clear();
            if (SlugcatStats.Name.values == null) return;

            foreach (string entry in SlugcatStats.Name.values.entries)
            {
                if (string.IsNullOrEmpty(entry) || ExcludedInternalIds.Contains(entry))
                {
                    continue;
                }

                SlugcatStats.Name nameObj = new SlugcatStats.Name(entry, false);
                bool isVanilla = entry == "White" || entry == "Yellow" || entry == "Red";
                bool isMsc = entry == "Gourmand" || entry == "Artificer" || entry == "Rivulet" ||
                             entry == "Spear" || entry == "Saint" || entry == "Inv" || entry == "Sofanthiel";

                if (isMsc && !ModManager.MSC) continue;

                string sourceTag = isVanilla ? "Vanilla" : isMsc ? "Downpour" : "Modded";
                Temperament temp = GuessTemperament(entry);

                AllCampaigns.Add(new CampaignInfo
                {
                    Id = entry,
                    DisplayName = FormatDisplayName(entry),
                    SourceTag = sourceTag,
                    DefaultTemperament = temp,
                    DefaultEnabled = entry != "Inv" && entry != "Sofanthiel",
                    SlugName = nameObj
                });
            }
        }

        private static Temperament GuessTemperament(string id)
        {
            string lower = id.ToLowerInvariant();
            if (lower.Contains("red") || lower.Contains("hunter") || lower.Contains("artificer") || lower.Contains("spear"))
                return Temperament.Aggressive;
            if (lower.Contains("yellow") || lower.Contains("monk") || lower.Contains("saint"))
                return Temperament.Cautious;
            return Temperament.Wary;
        }

        private static string FormatDisplayName(string entry)
        {
            switch (entry)
            {
                case "White": return "Survivor";
                case "Yellow": return "Monk";
                case "Red": return "Hunter";
                case "Spear": return "Spearmaster";
                default: return entry;
            }
        }
    }
}
`;

export const LIVING_CYCLES_MODELS_CS = `using System;
using System.Collections.Generic;
using UnityEngine;

namespace LivingCycles
{
    [Serializable]
    public class PlayerTrustEntry
    {
        public int PlayerNumber;
        public float Trust;
    }

    [Serializable]
    public class WandererProfile
    {
        public string Id;
        public string CampaignId;
        public int TemperamentInt;
        public int Karma;
        public bool KarmaReinforced;
        public string CurrentRegion;
        public string CurrentShelterRoom;
        public bool IsAlive;
        public int CyclesSurvived;
        public float ColorHueOffset;
        public List<PlayerTrustEntry> TrustEntries = new List<PlayerTrustEntry>();

        public Temperament Temperament
        {
            get => (Temperament)TemperamentInt;
            set => TemperamentInt = (int)value;
        }

        public float GetTrust(int playerNumber)
        {
            for (int i = 0; i < TrustEntries.Count; i++)
            {
                if (TrustEntries[i].PlayerNumber == playerNumber)
                    return TrustEntries[i].Trust;
            }
            return 0f;
        }

        public void AddTrust(int playerNumber, float delta)
        {
            for (int i = 0; i < TrustEntries.Count; i++)
            {
                if (TrustEntries[i].PlayerNumber == playerNumber)
                {
                    TrustEntries[i].Trust = Mathf.Clamp(TrustEntries[i].Trust + delta, -1f, 1f);
                    return;
                }
            }
            TrustEntries.Add(new PlayerTrustEntry
            {
                PlayerNumber = playerNumber,
                Trust = Mathf.Clamp(delta, -1f, 1f)
            });
        }
    }

    [Serializable]
    public class RosterSaveData
    {
        public int SaveSlot;
        public List<WandererProfile> Wanderers = new List<WandererProfile>();
    }
}
`;

export const LIVING_CYCLES_ROSTER_CS = `using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEngine;

namespace LivingCycles
{
    public class WorldRosterManager
    {
        private RosterSaveData _data = new RosterSaveData();
        private readonly Dictionary<AbstractCreature, WandererProfile> _spawnedProfiles =
            new Dictionary<AbstractCreature, WandererProfile>();
        private readonly System.Random _rng = new System.Random();

        private static readonly string[] FallbackRegions = { "SU", "HI", "DS", "CC", "GW", "SH", "SL", "SI", "LF", "UW" };

        private string GetSaveFilePath(int saveSlot)
        {
            string dir = Path.Combine(Application.persistentDataPath, "LivingCycles");
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
            return Path.Combine(dir, $"roster_slot_{saveSlot}.json");
        }

        public IReadOnlyList<WandererProfile> Profiles => _data.Wanderers;

        public void LoadOrCreateRoster(int saveSlot, RainWorldGame game)
        {
            _spawnedProfiles.Clear();
            string path = GetSaveFilePath(saveSlot);

            if (File.Exists(path))
            {
                try
                {
                    string json = File.ReadAllText(path);
                    RosterSaveData loaded = JsonUtility.FromJson<RosterSaveData>(json);
                    if (loaded != null && loaded.Wanderers != null && loaded.Wanderers.Count > 0)
                    {
                        _data = loaded;
                        EnsureTargetWandererCount();
                        return;
                    }
                }
                catch (Exception ex)
                {
                    Plugin.Instance?.Logger.LogWarning($"Failed to load roster: {ex.Message}");
                }
            }

            _data = new RosterSaveData { SaveSlot = saveSlot };
            EnsureTargetWandererCount();
            SaveRoster();
        }

        public void SaveRoster()
        {
            try
            {
                string json = JsonUtility.ToJson(_data, true);
                File.WriteAllText(GetSaveFilePath(_data.SaveSlot), json);
            }
            catch (Exception ex)
            {
                Plugin.Instance?.Logger.LogWarning($"Failed to save roster: {ex.Message}");
            }
        }

        public void EnsureTargetWandererCount()
        {
            int target = Plugin.Options?.WandererCount.Value ?? 9;
            List<CampaignInfo> allowed = CampaignCatalog.AllCampaigns
                .Where(c => Plugin.Options == null || Plugin.Options.IsCampaignAllowed(c.Id))
                .ToList();

            if (allowed.Count == 0)
            {
                allowed = CampaignCatalog.AllCampaigns.ToList();
            }
            if (allowed.Count == 0) return;

            while (_data.Wanderers.Count < target)
            {
                _data.Wanderers.Add(CreateRandomWanderer(allowed));
            }
        }

        private WandererProfile CreateRandomWanderer(List<CampaignInfo> pool)
        {
            CampaignInfo pick = pool[_rng.Next(pool.Count)];
            string region = FallbackRegions[_rng.Next(FallbackRegions.Length)];
            int roll = _rng.Next(100);
            Temperament temp = roll < 65 ? pick.DefaultTemperament : (Temperament)_rng.Next(3);

            return new WandererProfile
            {
                Id = Guid.NewGuid().ToString("N").Substring(0, 8),
                CampaignId = pick.Id,
                Temperament = temp,
                Karma = _rng.Next(2, 6),
                KarmaReinforced = _rng.Next(100) < 20,
                CurrentRegion = region,
                CurrentShelterRoom = $"{region}_S01",
                IsAlive = true,
                CyclesSurvived = _rng.Next(0, 5),
                ColorHueOffset = (float)(_rng.NextDouble() * 0.06 - 0.03)
            };
        }

        public void PopulateRegionWanderers(World world, bool safariShowcase = false)
        {
            string regionName = world.name;
            int[] shelters = world.shelters;
            if (shelters == null || shelters.Length == 0) return;

            int safariPlaced = 0;
            foreach (WandererProfile profile in _data.Wanderers)
            {
                if (!profile.IsAlive) continue;

                // In Safari Mode, relocate up to 4 wanderers directly into the chosen Safari region for quick testing
                if (!safariShowcase && profile.CurrentRegion != regionName) continue;
                if (safariShowcase && safariPlaced >= 4) break;

                AbstractRoom targetRoom = safariShowcase
                    ? world.GetAbstractRoom(shelters[safariPlaced % shelters.Length])
                    : (world.GetAbstractRoom(profile.CurrentShelterRoom) ?? world.GetAbstractRoom(shelters[_rng.Next(shelters.Length)]));

                if (targetRoom == null) continue;
                if (!safariShowcase)
                {
                    profile.CurrentShelterRoom = targetRoom.name;
                }
                else
                {
                    safariPlaced++;
                }

                WorldCoordinate spawnCoord = new WorldCoordinate(targetRoom.index, 12, 12, 0);
                AbstractCreature abs = new AbstractCreature(
                    world,
                    StaticWorld.GetCreatureTemplate(CreatureTemplate.Type.Slugcat),
                    null,
                    spawnCoord,
                    world.game.GetNewID()
                );

                // Initialize state as full-size NPC Slugcat from the profile's campaign
                SlugcatStats.Name slugName = new SlugcatStats.Name(profile.CampaignId, false);
                abs.state = new PlayerState(abs, -1, slugName, false);
                targetRoom.AddEntity(abs);
                _spawnedProfiles[abs] = profile;
            }
        }

        public void EnsureRoomWanderersRealized(Room room)
        {
            foreach (AbstractCreature abs in room.abstractRoom.creatures)
            {
                if (_spawnedProfiles.TryGetValue(abs, out WandererProfile profile))
                {
                    if (abs.realizedCreature is Player p)
                    {
                        p.isNPC = true;
                        WandererBrainRegistry.Attach(p, profile, isCoopSlot: false);
                    }
                }
            }
        }

        public bool TryGetProfile(Player player, out WandererProfile profile)
        {
            if (player?.abstractCreature != null && _spawnedProfiles.TryGetValue(player.abstractCreature, out profile))
                return true;
            profile = null;
            return false;
        }

        public void RegisterPlayerAggression(Player target, Player attacker, float damage)
        {
            if (!TryGetProfile(target, out WandererProfile profile)) return;
            int attackerNum = attacker.playerState?.playerNumber ?? 0;
            float penalty = Mathf.Max(0.2f, damage * 0.45f);
            profile.AddTrust(attackerNum, -penalty);

            // Witnesses in the same room also lose trust slightly
            if (target.room != null)
            {
                foreach (AbstractCreature otherAbs in target.room.abstractRoom.creatures)
                {
                    if (otherAbs.realizedCreature is Player witness && witness != target &&
                        TryGetProfile(witness, out WandererProfile witnessProfile))
                    {
                        witnessProfile.AddTrust(attackerNum, -0.15f);
                    }
                }
            }
        }

        public void HandleWandererDeath(Player deadPlayer)
        {
            if (!TryGetProfile(deadPlayer, out WandererProfile profile)) return;
            profile.IsAlive = false;

            if (deadPlayer.killTag?.realizedCreature is Player killer && !killer.isNPC)
            {
                profile.AddTrust(killer.playerState?.playerNumber ?? 0, -0.75f);
            }
        }

        public void SimulateCycleEnd(RainWorldGame game, bool playerSurvived)
        {
            List<CampaignInfo> allowed = CampaignCatalog.AllCampaigns
                .Where(c => Plugin.Options == null || Plugin.Options.IsCampaignAllowed(c.Id))
                .ToList();

            bool permadeath = Plugin.Options?.PermadeathOnZeroKarma.Value ?? false;

            for (int i = 0; i < _data.Wanderers.Count; i++)
            {
                WandererProfile p = _data.Wanderers[i];

                if (!p.IsAlive)
                {
                    ApplyDeathKarmaPenalty(ref p, i, permadeath, allowed);
                    _data.Wanderers[i] = p;
                    continue;
                }

                // If in active region, check if they actually realized & ate or reached a shelter
                bool survivedOffscreen = _rng.Next(100) < GetSurvivalChancePercent(p);
                if (survivedOffscreen)
                {
                    p.Karma = Mathf.Min(10, p.Karma + 1);
                    p.CyclesSurvived += 1;

                    // Chance to migrate to a neighboring region
                    if (_rng.Next(100) < 35)
                    {
                        p.CurrentRegion = FallbackRegions[_rng.Next(FallbackRegions.Length)];
                        p.CurrentShelterRoom = $"{p.CurrentRegion}_S01";
                    }
                }
                else
                {
                    p.IsAlive = false;
                    ApplyDeathKarmaPenalty(ref p, i, permadeath, allowed);
                }

                _data.Wanderers[i] = p;
            }

            SaveRoster();
        }

        private void ApplyDeathKarmaPenalty(ref WandererProfile p, int index, bool permadeath, List<CampaignInfo> allowed)
        {
            if (p.KarmaReinforced)
            {
                p.KarmaReinforced = false;
                p.IsAlive = true;
                return;
            }

            if (p.Karma <= 1)
            {
                if (permadeath && allowed.Count > 0)
                {
                    p = CreateRandomWanderer(allowed);
                }
                else
                {
                    p.Karma = 1;
                    p.IsAlive = true;
                }
            }
            else
            {
                p.Karma -= 1;
                p.IsAlive = true;
            }
        }

        private int GetSurvivalChancePercent(WandererProfile p)
        {
            switch (p.Temperament)
            {
                case Temperament.Aggressive: return 74;
                case Temperament.Wary: return 78;
                default: return 70;
            }
        }
    }
}
`;
