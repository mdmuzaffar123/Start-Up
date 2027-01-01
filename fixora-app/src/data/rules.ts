/** Fees, percentages and the business details. The owner changes them on the admin website. */
export type Rules = {
  /** Waived for Fixora Plus members. */
  visitFee: number;
  /** On everything the customer pays. */
  gstPercent: number;
  /** Fixora's part of a worker's job. */
  platformFeePercent: number;
  plusPercent: number;
  /** The most Plus takes off one booking. */
  plusMax: number;
  plusPlans: { id: '3m' | '12m'; days: number; price: number }[];
  companyName: string;
  /** Empty until the owner fills them in. */
  companyAddress: string;
  companyGstin: string;
};

/** Until the server's arrive. */
export const firstRules: Rules = {
  visitFee: 49,
  gstPercent: 18,
  platformFeePercent: 18,
  plusPercent: 10,
  plusMax: 400,
  plusPlans: [{ id: '3m', days: 91, price: 179 }, { id: '12m', days: 365, price: 499 }],
  companyName: 'Fixora',
  companyAddress: '',
  companyGstin: '',
};
