import { useRouter } from "expo-router";
import { useState } from "react";
import { Keyboard, View } from "react-native";
import { KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ColorRow } from "@/components/category/color-row";
import { IconChoice } from "@/components/category/icon-choice";
import { chunk } from "@/components/category/manage-labels";
import { DynamicIcon } from "@/components/dynamic-icon";
import { firstCyclePreview } from "@/components/onboarding/labels";
import {
  SettingsFootnote,
  SettingsPage,
} from "@/components/settings/settings-parts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DATE_PICKER_IS_DIALOG, DatePicker } from "@/components/ui/date-picker";
import { LedgerTile } from "@/components/ui/icon-tile";
import { ListDivider, ListSectionLabel } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { TextInput } from "@/components/ui/text-input";
import { createLedger, deleteLedger, updateLedger } from "@/data";
import { nextCategoryColor, nextCategoryIcon } from "@/domain/categories";
import { defaultFirstCycleEnd, planFirstCycle } from "@/domain/cycles";
import { formatDayMonth } from "@/domain/dates";
import { LEDGER_ICON_KEYS } from "@/domain/entries";
import { formatAmountInput, paiseToRupees, parseRupees } from "@/domain/money";
import { triggerHaptic } from "@/lib/haptics";
import { resetTabs } from "@/stores/reset-tabs";
import { showSnackbar } from "@/stores/snackbar.store";
import { CATEGORY_COLOR_KEYS, ICONS, ledgerIcon } from "@/theme";
import type {
  CalendarDate,
  LedgerLook,
  LedgerOverview,
  LedgerSwitches,
} from "@/types";

import {
  PeriodBudgetField,
  PeriodDateField,
  PersonalCard,
  TrackRow,
} from "./form-parts";
import {
  budgetCaption,
  CYCLES_OFF_CAPTION,
  cyclesOnCaption,
  cyclesTooEarlyMessage,
  deleteLedgerDescription,
  deleteLedgerTitle,
  incomeCaption,
  ledgerCreatedMessage,
  ledgerDeletedMessage,
  periodNote,
  TRACKS_NOTE,
  turnOffCyclesDescription,
} from "./labels";
import { InviteSheet } from "./invite-sheet";
import { MembersSection } from "./members-section";

type Form = LedgerLook &
  LedgerSwitches & {
    startDate: CalendarDate;
    /** The end as picked; null for none (a new ledger's first cycle then gets a month). */
    endDate: CalendarDate | null;
    /** The budget field's text. */
    budget: string;
  };

const ICON_COLUMNS = 7;
/** Room the pinned action row takes, so the budget field clears it above the keyboard. */
const FOOTER_SPACE = 88;

function startForm(
  overview: LedgerOverview | null,
  ledgers: readonly LedgerOverview[],
  today: CalendarDate,
): Form {
  if (overview) {
    const { ledger, period } = overview;
    const { name, icon, color, usesCycles, tracksIncome, tracksBudget } =
      ledger;
    const budgetPaise = period?.budgetPaise ?? null;
    return {
      name,
      icon,
      color,
      usesCycles,
      tracksIncome,
      tracksBudget,
      startDate: period?.startDate ?? today,
      endDate: period?.endDate ?? null,
      budget:
        budgetPaise === null
          ? ""
          : formatAmountInput(String(paiseToRupees(budgetPaise))),
    };
  }
  const looks = ledgers.map(({ ledger }) => ledger);
  return {
    name: "",
    icon: nextCategoryIcon(looks, LEDGER_ICON_KEYS),
    color: nextCategoryColor(looks, CATEGORY_COLOR_KEYS),
    // The canvas's new ledger: a trip or an event, with one period and a budget.
    usesCycles: false,
    tracksIncome: false,
    tracksBudget: true,
    startDate: today,
    endDate: null,
    budget: "",
  };
}

/**
 * New ledger and Edit ledger (canvas LedgerNew, LedgerEdit, LedgerPersonal): the name beside
 * its tile, the colour, the icon and the three switches. Nothing is saved until the button.
 *
 * "Dates and budget" shows for a new ledger and whenever Cycles is off. With Cycles on a new
 * ledger's dates are its first cycle, with the rules of the first-cycle screen; with Cycles
 * off the end is optional and, unlike a cycle's, still moves once it has passed. An existing
 * ledger's start never moves.
 *
 * Turning Cycles off asks first. Personal has no Delete and no Members, and a card saying why.
 * Any other ledger can be shared from its Members. Only the owner gets here: a member sees
 * `LedgerMemberView`.
 */
export function LedgerForm({
  overview,
  ledgers,
  today,
  onDeleted,
}: {
  /** The ledger to edit; null for a new one. */
  overview: LedgerOverview | null;
  /** Every ledger, for a new one's colour and icon. */
  ledgers: readonly LedgerOverview[];
  today: CalendarDate;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [form, setForm] = useState<Form>(() =>
    startForm(overview, ledgers, today),
  );
  const [picking, setPicking] = useState<"start" | "end" | null>(null);
  const [confirming, setConfirming] = useState<"cycles" | "delete" | null>(
    null,
  );
  const [inviting, setInviting] = useState(false);

  const ledger = overview?.ledger ?? null;
  const update = (changes: Partial<Form>) =>
    setForm((f) => ({ ...f, ...changes }));
  const pick = (changes: Partial<Form>) => {
    triggerHaptic("selection");
    update(changes);
  };

  // A new ledger's first cycle must contain today, like the one picked on first launch.
  const firstCycle = !ledger && form.usesCycles;
  const startDate =
    firstCycle && form.startDate > today ? today : form.startDate;
  const endDate =
    firstCycle && (form.endDate === null || form.endDate < today)
      ? defaultFirstCycleEnd(startDate, today)
      : form.endDate;
  const showsDates = !ledger || !form.usesCycles;
  const canSave = form.name.trim() !== "";

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/ledgers");
  };

  const setCycles = (usesCycles: boolean) => {
    if (!usesCycles && ledger?.usesCycles) {
      Keyboard.dismiss();
      setConfirming("cycles");
      return;
    }
    const start = overview?.period?.startDate;
    if (usesCycles && ledger && start && start > today) {
      showSnackbar({ message: cyclesTooEarlyMessage(start), tone: "error" });
      return;
    }
    // Cycles carry on from the saved dates, so an end picked meanwhile is dropped.
    update(
      usesCycles && overview
        ? { usesCycles, endDate: overview.period?.endDate ?? null }
        : { usesCycles },
    );
  };

  const pickDate = (date: CalendarDate) => {
    if (picking === "end") update({ endDate: date });
    else {
      // An end before the new start no longer makes sense: pick it again.
      const keepsEnd = form.endDate !== null && form.endDate >= date;
      update({ startDate: date, endDate: keepsEnd ? form.endDate : null });
    }
    setPicking(null);
  };

  const toggle = (field: "start" | "end") => {
    Keyboard.dismiss();
    setPicking((open) =>
      open === field && !DATE_PICKER_IS_DIALOG ? null : field,
    );
  };

  const save = () => {
    if (!canSave) return;
    const { name, icon, color, usesCycles, tracksIncome, tracksBudget } = form;
    const fields = {
      name,
      icon,
      color,
      usesCycles,
      tracksIncome,
      tracksBudget,
    };
    const typed = parseRupees(form.budget);
    const budgetPaise = typed !== null && typed > 0 ? typed : null;
    try {
      if (ledger) {
        // With Budget off its field is hidden, so what's stored stays.
        const kept = overview?.period?.budgetPaise ?? null;
        updateLedger(
          ledger.id,
          usesCycles
            ? fields
            : {
                ...fields,
                period: {
                  endDate,
                  budgetPaise: tracksBudget ? budgetPaise : kept,
                },
              },
          today,
        );
        if (overview?.isActive && usesCycles !== ledger.usesCycles) resetTabs();
      } else {
        createLedger(
          {
            ...fields,
            startDate,
            endDate,
            budgetPaise: tracksBudget ? budgetPaise : null,
          },
          today,
        );
      }
    } catch {
      showSnackbar({ message: "Couldn't save the ledger", tone: "error" });
      return;
    }
    Keyboard.dismiss();
    goBack();
    if (!ledger) {
      showSnackbar({ message: ledgerCreatedMessage(name), tone: "success" });
    }
  };

  const remove = () => {
    setConfirming(null);
    if (!ledger) return;
    try {
      deleteLedger(ledger.id);
    } catch {
      showSnackbar({ message: "Couldn't delete the ledger", tone: "error" });
      return;
    }
    triggerHaptic("medium");
    if (overview?.isActive) resetTabs();
    onDeleted?.();
    goBack();
    showSnackbar({
      message: ledgerDeletedMessage(ledger.name),
      tone: "success",
      icon: "delete",
    });
  };

  const picker =
    picking === null ? null : (
      <DatePicker
        key={picking}
        value={
          picking === "start"
            ? startDate
            : (endDate ?? (startDate > today ? startDate : today))
        }
        onChange={pickDate}
        onClose={() => setPicking(null)}
        minimumDate={
          picking === "end" ? (firstCycle ? today : startDate) : undefined
        }
        maximumDate={picking === "start" && firstCycle ? today : undefined}
      />
    );

  const datesNote = () => {
    if (!firstCycle || endDate === null) {
      return periodNote(form.name, endDate, today);
    }
    const { range, repeat } = firstCyclePreview(
      planFirstCycle({ startDate, endDate }, today, 1),
    );
    return `First cycle ${range}. ${repeat}. The start can be in the past; the end has to be today or later.`;
  };

  return (
    <SettingsPage
      title={ledger ? "Edit ledger" : "New ledger"}
      backTo="/ledgers"
      className="gap-3.5"
      keyboardOffset={FOOTER_SPACE}
      footer={
        <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
          <View
            className="flex-row gap-2.5 bg-background px-screen pt-2"
            style={{ paddingBottom: bottom + 12 }}
          >
            {ledger && !ledger.isPersonal ? (
              <Button
                variant="destructiveSoft"
                size="icon"
                accessibilityLabel="Delete ledger"
                onPress={() => {
                  Keyboard.dismiss();
                  setConfirming("delete");
                }}
              >
                <DynamicIcon {...ICONS.delete} size={20} />
              </Button>
            ) : null}
            <Button
              size="action"
              className="flex-1"
              labelClassName="font-extrabold"
              disabled={!canSave}
              onPress={save}
            >
              {ledger ? "Save changes" : "Create ledger"}
            </Button>
          </View>
        </KeyboardStickyView>
      }
    >
      <View className="flex-row items-center gap-3">
        <LedgerTile color={form.color} icon={form.icon} size="field" />
        <View className="h-12 flex-1 justify-center rounded-button border-[1.5px] border-ink bg-raised px-4">
          <TextInput
            value={form.name}
            onChangeText={(name) => update({ name })}
            accessibilityLabel="Ledger name"
            placeholder="Ledger name, e.g. Flat or Trip"
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={40}
            returnKeyType="done"
            className="h-full text-base font-bold"
          />
        </View>
      </View>

      <View className="gap-2" accessibilityRole="radiogroup">
        <ListSectionLabel>Colour</ListSectionLabel>
        <ColorRow
          value={form.color}
          maxSize={30}
          onChange={(color) => pick({ color })}
        />
      </View>

      <View className="gap-2" accessibilityRole="radiogroup">
        <ListSectionLabel>Icon</ListSectionLabel>
        <View className="gap-1.5">
          {chunk(LEDGER_ICON_KEYS, ICON_COLUMNS).map((row, r) => (
            <View key={r} className="flex-row gap-1.5">
              {row.map((icon) => (
                <IconChoice
                  key={icon}
                  icon={icon}
                  glyph={ledgerIcon(icon)}
                  color={form.color}
                  selected={icon === form.icon}
                  onPress={() => pick({ icon })}
                  className="h-10 flex-1"
                />
              ))}
            </View>
          ))}
        </View>
      </View>

      <View className="gap-2">
        <ListSectionLabel>What it tracks</ListSectionLabel>
        <Card variant="list">
          <TrackRow
            title="Cycles"
            caption={
              !form.usesCycles
                ? CYCLES_OFF_CAPTION
                : overview
                  ? cyclesOnCaption(overview, today)
                  : "Each cycle repeats the one before it"
            }
            checked={form.usesCycles}
            onCheckedChange={setCycles}
          />
          <ListDivider />
          <TrackRow
            title="Income"
            caption={incomeCaption(overview, form)}
            checked={form.tracksIncome}
            onCheckedChange={(tracksIncome) => update({ tracksIncome })}
          />
          <ListDivider />
          <TrackRow
            title="Budget"
            caption={budgetCaption(overview, form)}
            checked={form.tracksBudget}
            onCheckedChange={(tracksBudget) => update({ tracksBudget })}
          />
        </Card>
        {ledger && !ledger.isPersonal ? (
          <SettingsFootnote>{TRACKS_NOTE}</SettingsFootnote>
        ) : null}
      </View>

      {showsDates ? (
        <View className="gap-2">
          <ListSectionLabel>
            {form.tracksBudget ? "Dates and budget" : "Dates"}
          </ListSectionLabel>
          <View className="flex-row gap-2.5">
            <PeriodDateField
              caption="Start"
              label={formatDayMonth(startDate)}
              onPress={ledger ? undefined : () => toggle("start")}
            />
            <PeriodDateField
              caption={firstCycle ? "End" : "End (optional)"}
              label={endDate === null ? "No end" : formatDayMonth(endDate)}
              onPress={() => toggle("end")}
              onClear={
                !firstCycle && endDate !== null
                  ? () => update({ endDate: null })
                  : undefined
              }
            />
          </View>
          {DATE_PICKER_IS_DIALOG ? null : picker}
          {form.tracksBudget ? (
            <PeriodBudgetField
              value={form.budget}
              onChangeText={(budget) => update({ budget })}
            />
          ) : null}
          <SettingsFootnote>{datesNote()}</SettingsFootnote>
        </View>
      ) : null}

      {ledger?.isPersonal ? <PersonalCard /> : null}

      {overview && !overview.ledger.isPersonal ? (
        <>
          <MembersSection
            overview={overview}
            onInvite={() => {
              Keyboard.dismiss();
              setInviting(true);
            }}
          />
          <InviteSheet
            open={inviting}
            onClose={() => setInviting(false)}
            ledger={overview.ledger}
            people={overview.members.length}
          />
        </>
      ) : null}

      {DATE_PICKER_IS_DIALOG ? picker : null}

      {ledger ? (
        <>
          <AlertDialog
            open={confirming === "cycles"}
            onOpenChange={(open) => setConfirming(open ? "cycles" : null)}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Turn off cycles?</AlertDialogTitle>
                <AlertDialogDescription>
                  {turnOffCyclesDescription(ledger.name, {
                    startDate,
                    endDate,
                  })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  <Text>Cancel</Text>
                </AlertDialogCancel>
                <AlertDialogAction
                  level="accent"
                  onPress={() => {
                    setConfirming(null);
                    update({ usesCycles: false });
                  }}
                >
                  <Text>Turn off</Text>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog
            open={confirming === "delete"}
            onOpenChange={(open) => setConfirming(open ? "delete" : null)}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {deleteLedgerTitle(ledger.name)}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {deleteLedgerDescription(
                    ledger.name,
                    ledger.usesCycles,
                    overview?.members.length ?? 1,
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  <Text>Cancel</Text>
                </AlertDialogCancel>
                <AlertDialogAction variant="destructive" onPress={remove}>
                  <Text>Delete</Text>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : null}
    </SettingsPage>
  );
}
