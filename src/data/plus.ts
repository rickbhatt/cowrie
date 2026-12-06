/**
 * Whether Cowrie Plus is active for the user. Always false until Cowrie Plus is built
 * (RevenueCat entitlement); Settings › Account › Delete account warns to cancel it then.
 */
export function usePlusActive(): boolean {
  return false;
}
