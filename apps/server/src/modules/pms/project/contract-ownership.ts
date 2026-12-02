/** BMS snapshots are replaced only through the validated BMS handoff operation. */
export function isBmsContractSnapshot(contract: { billingTypeCode?: string | null; memo?: string | null }) {
  return contract.billingTypeCode === 'bms-billing-plan' || Boolean(contract.memo?.includes('BMS 계약번호:'));
}
