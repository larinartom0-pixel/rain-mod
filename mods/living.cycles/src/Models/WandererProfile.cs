using System;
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
