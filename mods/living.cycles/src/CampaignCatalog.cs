using System.Collections.Generic;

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
