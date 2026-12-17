using System.Collections.Generic;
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
