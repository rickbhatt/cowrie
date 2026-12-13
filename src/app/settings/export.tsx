import { useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CycleChoiceSheet } from "@/components/cycles/cycle-picker-sheet";
import { DynamicIcon } from "@/components/dynamic-icon";
import {
  exportContents,
  exportCycleCaption,
  pdfPagesLabel,
} from "@/components/export/labels";
import { SettingsPage } from "@/components/settings/settings-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ListRow, ListSectionLabel } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { useCycleList, useCycleReport, useToday } from "@/data";
import { cycleProgress } from "@/domain/analytics";
import { formatDateRange } from "@/domain/dates";
import { reportFileName, reportPageCount } from "@/domain/report-html";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";

/**
 * Manage → Export (canvas Export): pick a cycle (the current one to start with; any cycle
 * that has started), see what its PDF holds, then Download or Share it. The choice is this
 * screen's own: it doesn't change the cycle the tabs show.
 */
export default function ExportScreen() {
  const { bottom } = useSafeAreaInsets();
  const today = useToday();
  const cycles = useCycleList(today);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // A pick that's gone (a restore, say) falls back to the current cycle.
  const item =
    cycles.find((c) => c.cycle.id === pickedId) ??
    cycles.find((c) => c.isCurrent) ??
    cycles[0];
  const report = useCycleReport(item?.cycle.id, today);
  const dates = item
    ? formatDateRange(item.cycle.startDate, item.cycle.endDate)
    : "";
  const caption = item
    ? exportCycleCaption(
        item.status,
        cycleProgress(item.cycle, today).daysLeftWithToday,
      )
    : "";

  const notReady = () =>
    showSnackbar({ message: "PDF export is coming soon", tone: "info" });

  return (
    <SettingsPage
      title="Export"
      footer={
        <View
          className="gap-2.5 bg-background px-screen pt-2"
          style={{ paddingBottom: bottom + 12 }}
        >
          <Button
            size="action"
            disabled={!report}
            onPress={notReady}
            accessibilityLabel="Download the PDF"
          >
            <DynamicIcon {...ICONS.download} size={20} />
            <Text>Download</Text>
          </Button>
          <Button
            variant="lilac"
            size="action"
            disabled={!report}
            onPress={notReady}
            accessibilityLabel="Share the PDF"
          >
            <DynamicIcon {...ICONS.share} size={20} />
            <Text>Share</Text>
          </Button>
        </View>
      }
    >
      <ListSectionLabel>Cycle</ListSectionLabel>
      <Card variant="list" className="overflow-hidden py-0">
        {item ? (
          <ListRow
            title={dates}
            titleClassName="font-bold"
            subtitle={caption}
            value="Change"
            chevron
            className="h-auto min-h-[60px] py-2.5"
            onPress={() => setPickerOpen(true)}
            accessibilityLabel={`Cycle ${dates}, ${caption}. Change`}
          />
        ) : null}
      </Card>

      {report ? (
        <>
          <ListSectionLabel className="pt-2">The PDF</ListSectionLabel>
          <Card className="gap-2.5 p-4">
            <View className="gap-0.5">
              <Text className="text-[15px] font-extrabold">
                {reportFileName(report.cycle.startDate, report.cycle.endDate)}
              </Text>
              <Text className="text-xs font-semibold text-muted-foreground">
                {pdfPagesLabel(reportPageCount(report))}
              </Text>
            </View>
            <View className="h-px bg-hairline" />
            {exportContents(report).map((content) => (
              <View key={content.title} className="flex-row items-start gap-2">
                <DynamicIcon
                  {...ICONS.checkBold}
                  size={16}
                  className="mt-px text-success"
                />
                <View className="min-w-0 flex-1 gap-px">
                  <Text className="text-[13px] font-extrabold">
                    {content.title}
                  </Text>
                  <Text className="text-xs font-semibold text-muted-foreground">
                    {content.sub}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <CycleChoiceSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        items={cycles}
        selectedId={item?.cycle.id}
        onPick={(picked) => setPickedId(picked.cycle.id)}
      />
    </SettingsPage>
  );
}
