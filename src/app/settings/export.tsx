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
import {
  getExportFolder,
  setExportFolder,
  useActiveLedger,
  useExportCycles,
  useLedgerView,
  useCycleReport,
  useToday,
} from "@/data";
import { cycleProgress } from "@/domain/analytics";
import { formatDateRange } from "@/domain/dates";
import {
  renderReportHtml,
  reportFileName,
  reportPageCount,
} from "@/domain/report-html";
import {
  canSaveToDownloads,
  loadReportAssets,
  printReportPdf,
  savePdfToDownloads,
  savePdfToFolder,
  sharePdf,
} from "@/lib/report-pdf";
import { reportError } from "@/lib/sentry";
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
  const cycles = useExportCycles(today);
  const view = useLedgerView();
  const usesCycles = view.period === "cycles";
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
        view.period,
      )
    : "";

  const ledger = useActiveLedger();
  const [busy, setBusy] = useState<"download" | "share" | null>(null);

  /** Prints the picked cycle's PDF to the cache, under the name shown below. */
  const makePdf = async () => {
    if (!report) throw new Error("No report to export");
    const html = renderReportHtml({
      report,
      ledgerName: ledger.name,
      generatedOn: today,
      assets: await loadReportAssets(),
    });
    return printReportPdf(
      html,
      reportFileName(report.cycle.startDate, report.cycle.endDate),
    );
  };

  const run = async (
    kind: "download" | "share",
    action: () => Promise<void>,
  ) => {
    if (busy) return;
    setBusy(kind);
    try {
      await action();
    } catch (error) {
      reportError(`Couldn't ${kind} the PDF`, error);
      showSnackbar({
        message:
          kind === "download"
            ? "Couldn't save the PDF. Try again."
            : "Couldn't share the PDF. Try again.",
        tone: "error",
      });
    } finally {
      setBusy(null);
    }
  };

  const download = () =>
    run("download", async () => {
      const pdf = await makePdf();
      if (canSaveToDownloads()) {
        await savePdfToDownloads(pdf);
        showSnackbar({ message: "PDF saved to Download", tone: "success" });
        return;
      }
      const saved = await savePdfToFolder(pdf, getExportFolder());
      if (!saved) return;
      setExportFolder(saved.folderUri);
      showSnackbar({ message: `PDF saved to ${saved.folderName}`, tone: "success" });
    });

  const share = () =>
    run("share", async () => {
      const pdf = await makePdf();
      await sharePdf(pdf, pdf.name);
    });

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
            disabled={!report || busy !== null}
            onPress={download}
            accessibilityLabel="Download the PDF"
          >
            <DynamicIcon {...ICONS.download} size={20} />
            <Text>{busy === "download" ? "Making PDF…" : "Download"}</Text>
          </Button>
          <Button
            variant="lilac"
            size="action"
            disabled={!report || busy !== null}
            onPress={share}
            accessibilityLabel="Share the PDF"
          >
            <DynamicIcon {...ICONS.share} size={20} />
            <Text>{busy === "share" ? "Making PDF…" : "Share"}</Text>
          </Button>
        </View>
      }
    >
      <ListSectionLabel>{usesCycles ? "Cycle" : ledger.name}</ListSectionLabel>
      <Card variant="list" className="overflow-hidden py-0">
        {item && !usesCycles ? (
          // One period: nothing else to pick.
          <ListRow
            title={dates}
            titleClassName="font-bold"
            subtitle={caption}
            className="h-auto min-h-[60px] py-2.5"
          />
        ) : item ? (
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
        ) : (
          <ListRow title="Nothing to export yet" />
        )}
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
            {exportContents(report, view).map((content) => (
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

      {usesCycles ? (
        <CycleChoiceSheet
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          items={cycles}
          selectedId={item?.cycle.id}
          onPick={(picked) => setPickedId(picked.cycle.id)}
        />
      ) : null}
    </SettingsPage>
  );
}
