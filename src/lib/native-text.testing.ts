/*
 * Test-only: what a TextInput shows. Never import this from app code.
 */

type Element = {
  props: { value?: string; defaultValue?: string };
  unstable_fiber: unknown;
};
type Fiber = { stateNode: unknown; return: Fiber | null };
type Written = {
  setNativeProps?: {
    mock?: { calls: [{ text?: string }][]; contexts: unknown[] };
  };
};

/**
 * The text a field shows: the last text JS wrote to it (`setNativeText`, which React Native's
 * Jest TextInput mock records as `setNativeProps` calls), else the text it mounted with.
 * Inputs own their text natively, so their props don't follow what they show. Pass the
 * element from a query, e.g. `shownText(screen.getByLabelText("Note"))`.
 */
export function shownText(element: Element): string | undefined {
  let fiber = element.unstable_fiber as Fiber | null;
  for (; fiber; fiber = fiber.return) {
    const input = fiber.stateNode as Written | null;
    const mock = input?.setNativeProps?.mock;
    if (!mock) continue;
    // The mock is shared by every TextInput: keep this input's own writes.
    const texts = mock.calls.flatMap(([props], i) =>
      mock.contexts[i] !== input || props.text === undefined
        ? []
        : [props.text],
    );
    if (texts.length > 0) return texts[texts.length - 1];
    break;
  }
  return element.props.value ?? element.props.defaultValue;
}
