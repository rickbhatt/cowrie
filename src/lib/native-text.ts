import type { ComponentRef } from "react";
import { codegenNativeCommands, Platform, type TextInput } from "react-native";

type TextInputInstance = ComponentRef<typeof TextInput>;

/**
 * React Native's own Android text input command (what a controlled `value` uses), built with
 * the public `codegenNativeCommands`: it dispatches by name to the input's native view.
 */
const androidCommands = codegenNativeCommands<{
  setTextAndSelection(
    input: TextInputInstance,
    mostRecentEventCount: number,
    text: string | null,
    start: number,
    end: number,
  ): void;
}>({ supportedCommands: ["setTextAndSelection"] });

/**
 * Writes `text` into an uncontrolled TextInput as of the keystroke numbered `eventCount`
 * (native ignores it if more was typed since), with the caret at `caret`, or left where it
 * is when that's omitted.
 *
 * Android uses the `setTextAndSelection` command because `setNativeProps({ text })` goes
 * through the shadow tree, which skips a text equal to the last one written from JS
 * (AndroidTextInputShadowNode::updateStateIfNeeded). So restoring the same text twice in a row,
 * e.g. dropping a third decimal and then a fourth, left the typed digit in the field.
 */
export function setNativeText(
  input: TextInputInstance | null,
  text: string,
  eventCount: number,
  caret?: number,
) {
  if (!input) return;
  if (Platform.OS === "android") {
    // Text and caret in one command: moving the caret afterwards let it flick to the old
    // index first, and the keyboard could keep that one.
    const at = caret ?? -1;
    androidCommands.setTextAndSelection(input, eventCount, text, at, at);
  } else {
    input.setNativeProps({ text, mostRecentEventCount: eventCount });
    if (caret !== undefined) input.setSelection?.(caret, caret);
  }
}
