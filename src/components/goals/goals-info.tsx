import { DynamicIcon } from "@/components/dynamic-icon";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { ICONS } from "@/theme";

export const GOALS_INFO_TITLE = "How goals work";
export const GOALS_INFO_TEXT =
  "Every cycle's savings count toward all your goals. Changing or removing an amount in one goal doesn't touch the others.";

/** The (i) beside the Goals title (canvas Goals): 32 px, an 18 px muted glyph. */
export function GoalsInfoButton({ onPress }: { onPress: () => void }) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel={GOALS_INFO_TITLE}
      hitSlop={6}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="size-8 items-center justify-center"
    >
      <DynamicIcon
        {...ICONS.info}
        size={18}
        className="text-muted-foreground"
      />
    </StyledPressableScale>
  );
}

/**
 * "How goals work" (canvas Goals · dialogs): opens by itself on the first visit to Goals and
 * from the (i). Got it or Back closes it.
 */
export function GoalsInfoDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{GOALS_INFO_TITLE}</AlertDialogTitle>
          <AlertDialogDescription>{GOALS_INFO_TEXT}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction level="accent" onPress={onClose}>
            <Text>Got it</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
