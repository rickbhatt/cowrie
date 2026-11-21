import { Fragment } from "react";

import { CategoryTile } from "@/components/ui/icon-tile";
import { SettingsPage } from "@/components/settings/settings-parts";
import { Card } from "@/components/ui/card";
import { ListDivider, ListRow } from "@/components/ui/list-row";
import { useCategories } from "@/data";

/** Settings → Categories: every category in display order, hidden ones marked. */
export default function CategorySettings() {
  const categories = useCategories();
  return (
    <SettingsPage title="Categories">
      <Card variant="list">
        {categories.map((category, i) => (
          <Fragment key={category.id}>
            {i > 0 ? <ListDivider className="ml-[60px]" /> : null}
            <ListRow
              title={category.name}
              subtitle={category.isHidden ? "Hidden" : undefined}
              leading={
                <CategoryTile
                  color={category.color}
                  icon={category.icon}
                  size="sm"
                />
              }
            />
          </Fragment>
        ))}
      </Card>
    </SettingsPage>
  );
}
