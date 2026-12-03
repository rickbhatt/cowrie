import { useState } from "react";
import { Keyboard, Pressable, View, type Insets } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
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
import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { CategoryTile } from "@/components/ui/icon-tile";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { TextInput } from "@/components/ui/text-input";
import { addCategory, deleteCategory, updateCategory } from "@/data";
import { nextCategoryColor, nextCategoryIcon } from "@/domain/categories";
import { triggerHaptic } from "@/lib/haptics";
import { showSnackbar } from "@/stores/snackbar.store";
import { CATEGORY_COLOR_KEYS, ICONS, useCategoryColor } from "@/theme";
import type {
  Category,
  CategoryColor,
  CategoryIcon,
  CategorySheetTarget,
} from "@/types";

import { IconChoice } from "./icon-choice";
import { swatchLayout } from "./swatch-layout";
import {
  categoryAddedMessage,
  categoryDeletedMessage,
  categoryIconChoices,
  categoryNameProblem,
  chunk,
  deleteCategoryDescription,
  deleteCategoryTitle,
  swatchLabel,
} from "./manage-labels";

type CategoryForm = {
  name: string;
  icon: CategoryIcon;
  color: CategoryColor;
  isHidden: boolean;
};

const ICON_COLUMNS = 7;

function startForm(
  target: CategorySheetTarget,
  categories: readonly Category[],
): CategoryForm {
  if (target.kind === "edit") {
    const { name, icon, color, isHidden } = target.category;
    return { name, icon, color, isHidden };
  }
  return {
    name: "",
    icon: nextCategoryIcon(categories, categoryIconChoices()),
    color: nextCategoryColor(categories, CATEGORY_COLOR_KEYS),
    isHidden: false,
  };
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text className="text-xs font-extrabold tracking-[0.5px] text-muted-foreground uppercase">
      {children}
    </Text>
  );
}

/**
 * A colour dot (32 px, smaller on narrow screens; see `swatchLayout`); the picked one gets a
 * card-coloured gap and a 2 px ring in its hue.
 */
function ColorChoice({
  color,
  selected,
  size,
  hitSlop,
  onPress,
}: {
  color: CategoryColor;
  selected: boolean;
  size: number;
  hitSlop: Insets;
  onPress: () => void;
}) {
  const { solid } = useCategoryColor(color);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={swatchLabel(color)}
      accessibilityState={{ checked: selected }}
      hitSlop={hitSlop}
      onPress={onPress}
      className="rounded-full active:opacity-70"
      style={{ backgroundColor: solid, width: size, height: size }}
    >
      {selected ? (
        <View
          pointerEvents="none"
          className="absolute -inset-[5px] rounded-full border-2 border-ink"
        />
      ) : null}
    </Pressable>
  );
}

/**
 * Add or edit a category (canvas Categories · Edit sheet): a live preview tile beside the
 * name, the icon grid, the colour row, then (editing) "Hide category", Delete and Save.
 * Deleting never touches expenses: they keep showing the category and can be moved to
 * another one in Edit expense. Delete asks first ("Delete Pets?"); there's no Undo.
 *
 * A new category starts with the first icon and colour no category uses yet, and the name
 * field focused.
 */
export function CategorySheet({
  open,
  target,
  categories,
  onClose,
}: {
  open: boolean;
  target: CategorySheetTarget;
  /** Every live category, hidden ones too (for duplicate names and the next icon/colour). */
  categories: readonly Category[];
  onClose: () => void;
}) {
  const sheet = useControlledSheet(open, onClose);
  const [form, setForm] = useState<CategoryForm>(() =>
    startForm(target, categories),
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Start fresh each time the sheet opens; closing keeps the form while it slides away.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setForm(startForm(target, categories));
      setConfirmingDelete(false);
    }
  }

  const editing = target.kind === "edit" ? target.category : null;
  // Only while open: once Add saves, the new category joins `categories` while the sheet is
  // still sliding away, and its name would clash with itself.
  const problem = open
    ? categoryNameProblem(form.name, categories, editing?.id ?? null)
    : null;
  const icons = categoryIconChoices();
  // Until the row is measured, assume it's wide enough for the canvas's 32 px dots.
  const [swatchRowWidth, setSwatchRowWidth] = useState(350);
  const swatches = swatchLayout(swatchRowWidth, CATEGORY_COLOR_KEYS.length);
  const update = (changes: Partial<CategoryForm>) =>
    setForm((f) => ({ ...f, ...changes }));
  const pick = (changes: Partial<CategoryForm>) => {
    triggerHaptic("selection");
    update(changes);
  };

  const save = () => {
    if (problem) return;
    try {
      if (editing) {
        updateCategory(editing.id, form);
      } else {
        addCategory(form);
      }
    } catch {
      showSnackbar({ message: "Couldn't save the category", tone: "error" });
      return;
    }
    Keyboard.dismiss();
    onClose();
    if (!editing) {
      showSnackbar({
        message: categoryAddedMessage(form.name),
        tone: "success",
      });
    }
  };

  const askToDelete = () => {
    Keyboard.dismiss();
    setConfirmingDelete(true);
  };

  const remove = () => {
    setConfirmingDelete(false);
    if (!editing) return;
    try {
      deleteCategory(editing.id);
    } catch {
      showSnackbar({ message: "Couldn't delete the category", tone: "error" });
      return;
    }
    triggerHaptic("medium");
    onClose();
    showSnackbar({
      message: categoryDeletedMessage(editing.name),
      tone: "success",
      icon: "delete",
    });
  };

  return (
    <Sheet
      {...sheet}
      title={editing ? "Edit category" : "New category"}
      className="gap-3.5"
      actions={
        <SheetActions>
          {editing ? (
            <Button
              variant="destructiveSoft"
              size="icon"
              accessibilityLabel="Delete category"
              onPress={askToDelete}
            >
              <DynamicIcon {...ICONS.delete} size={20} />
            </Button>
          ) : null}
          <Button
            size="action"
            className="flex-1"
            labelClassName="font-extrabold"
            disabled={problem !== null}
            onPress={save}
          >
            {editing ? "Save" : "Add category"}
          </Button>
        </SheetActions>
      }
    >
      <View className="gap-1.5">
        <View className="flex-row items-center gap-3">
          <CategoryTile color={form.color} icon={form.icon} size="field" />
          <View className="h-12 flex-1 justify-center rounded-button border-[1.5px] border-ink bg-raised px-4">
            <TextInput
              value={form.name}
              onChangeText={(name) => update({ name })}
              accessibilityLabel="Category name"
              placeholder="Category name"
              autoFocus={!editing}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={40}
              returnKeyType="done"
              className="h-full text-base font-bold"
            />
          </View>
        </View>
        {problem?.message ? (
          <Text className="pl-[60px] text-xs font-semibold text-destructive">
            {problem.message}
          </Text>
        ) : null}
      </View>

      <View className="gap-2" accessibilityRole="radiogroup">
        <SectionLabel>Icon</SectionLabel>
        {chunk(icons, ICON_COLUMNS).map((row, r) => (
          <View key={r} className="flex-row gap-1.5">
            {row.map((icon) => (
              <IconChoice
                key={icon}
                icon={icon}
                color={form.color}
                selected={icon === form.icon}
                onPress={() => pick({ icon })}
                className="h-[42px] flex-1"
              />
            ))}
            {/* Keep a short last row on the grid's columns. */}
            {Array.from({ length: ICON_COLUMNS - row.length }, (_, i) => (
              <View key={`gap-${i}`} className="flex-1" />
            ))}
          </View>
        ))}
      </View>

      <View className="gap-2" accessibilityRole="radiogroup">
        <SectionLabel>Colour</SectionLabel>
        <View
          className="flex-row justify-between px-[5px] py-[5px]"
          onLayout={(e) => setSwatchRowWidth(e.nativeEvent.layout.width)}
        >
          {CATEGORY_COLOR_KEYS.map((color) => (
            <ColorChoice
              key={color}
              color={color}
              selected={color === form.color}
              size={swatches.size}
              hitSlop={swatches.hitSlop}
              onPress={() => pick({ color })}
            />
          ))}
        </View>
      </View>

      {editing ? (
        <View className="h-12 flex-row items-center gap-3 px-0.5">
          <View className="flex-1 gap-px">
            <Text className="text-[15px] font-bold">Hide category</Text>
            <Text className="text-xs font-semibold text-muted-foreground">
              Past expenses keep it
            </Text>
          </View>
          <Switch
            checked={form.isHidden}
            onCheckedChange={(isHidden) => update({ isHidden })}
            accessibilityLabel="Hide category"
          />
        </View>
      ) : null}

      <AlertDialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
        {editing ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{deleteCategoryTitle(editing.name)}</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteCategoryDescription(editing.name)}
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
        ) : null}
      </AlertDialog>
    </Sheet>
  );
}
