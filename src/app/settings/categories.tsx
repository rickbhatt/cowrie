import { useState } from "react";

import { CategorySheet } from "@/components/category/category-sheet";
import { CATEGORY_LIST_HINT } from "@/components/category/manage-labels";
import { SortableCategoryList } from "@/components/category/sortable-category-list";
import {
  HeaderActionButton,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { reorderCategories, useCategories } from "@/data";
import { showSnackbar } from "@/stores/snackbar.store";
import type { CategorySheetTarget } from "@/types";

/**
 * Settings → Categories (canvas Manage categories): every category in display order, hidden
 * ones too. + adds one, a tap edits one (icon, colour, hide, delete), and the
 * grip drags to reorder.
 */
export default function CategorySettings() {
  const categories = useCategories();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [target, setTarget] = useState<CategorySheetTarget>({ kind: "new" });
  const [dragging, setDragging] = useState(false);

  const openSheet = (next: CategorySheetTarget) => {
    setTarget(next);
    setSheetOpen(true);
  };

  const reorder = (ids: string[]) => {
    try {
      reorderCategories(ids);
    } catch {
      showSnackbar({ message: "Couldn't save the new order", tone: "error" });
    }
  };

  const editingId =
    sheetOpen && target.kind === "edit" ? target.category.id : null;

  return (
    <SettingsPage
      title="Categories"
      className="gap-3"
      scrollEnabled={!dragging}
      action={
        <HeaderActionButton
          icon="add"
          accessibilityLabel="Add category"
          onPress={() => openSheet({ kind: "new" })}
        />
      }
    >
      <Text className="px-1.5 text-[13px] font-semibold text-muted-foreground">
        {CATEGORY_LIST_HINT}
      </Text>
      <Card variant="list" className="overflow-hidden">
        <SortableCategoryList
          categories={categories}
          selectedId={editingId}
          onPress={(category) => openSheet({ kind: "edit", category })}
          onReorder={reorder}
          onDragChange={setDragging}
        />
      </Card>
      <CategorySheet
        open={sheetOpen}
        target={target}
        categories={categories}
        onClose={() => setSheetOpen(false)}
      />
    </SettingsPage>
  );
}
