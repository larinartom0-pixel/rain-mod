using System;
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
