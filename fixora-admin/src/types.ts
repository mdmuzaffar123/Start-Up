/** What the backend sends: fixora-backend/app/schemas/crm.py and admin.py. Money is in rupees. */

export type Totals = {
  sales: number; workers: number; gst: number; income: number; discounts: number; tips: number; unpaid: number; plus: number; rewards: number;
  jobs: number; bookings: number; cancelled: number; newCustomers: number; visitors: number;
};
export type Bucket = { key: string; sales: number; workers: number; gst: number; income: number; jobs: number; newCustomers: number; visitors: number };
export type RankRow = { name: string; jobs: number; amount: number };
export type By = 'hour' | 'day' | 'week' | 'month';
export type DashboardData = { by: By; totals: Totals; before: Totals; buckets: Bucket[]; services: RankRow[]; areas: RankRow[] };

export type BookingStatus = 'confirmed' | 'assigned' | 'on_the_way' | 'in_progress' | 'completed' | 'cancelled';
export type PaymentStatus = 'due' | 'paid' | 'collected' | 'refunded';
export type TodayVisit = { code: string; time: string; status: BookingStatus; customer: string; worker: string | null; service: string; more: number };
export type Attention = {
  noWorker: number; workersWaiting: number; helpersWaiting: number; messages: number; refunds: number;
  toPay: number; toPayAmount: number; unpaid: number; unpaidAmount: number;
};
export type BusyCell = { weekday: number; time: string; visits: number };
export type Now = { today: string; visits: TodayVisit[]; attention: Attention; workersOnline: number; workers: number; customers: number; busy: BusyCell[] };

export type Page<T> = { total: number; rows: T[] };
export type BookingRow = {
  code: string; status: BookingStatus; date: string; time: string; contactName: string; area: string; service: string; more: number;
  worker: string | null; total: number; paymentStatus: PaymentStatus; rating: number | null;
};
export type Ticket = { id: number; topic: string; message: string; reply: string; status: string; createdAt: string };
export type BookingDetail = {
  code: string; status: BookingStatus; history: Record<string, string>; createdAt: string; date: string; time: string;
  items: { name: string; package: string | null; price: number; qty: number }[];
  customerId: number; contactName: string; phone: string; address: string; lat: number | null; lng: number | null;
  workerId: number | null; worker: string | null; workerPhone: string | null;
  paymentMethod: string; paymentStatus: PaymentStatus; coupon: string | null;
  itemTotal: number; visitFee: number; discount: number; tax: number; total: number; tip: number;
  payout: number | null; income: number | null; // null for staff who don't see money
  rating: number | null; reviewTags: string[]; review: string; customerRating: number | null;
  payments: { purpose: string; amount: number; status: string; provider: string; createdAt: string }[];
  tickets: Ticket[]; slots: Record<string, string[]>;
};
export type WorkerChoice = { userId: number; name: string; online: boolean; rating: number | null; jobs: number; km: number | null; busy: boolean };

export type CustomerRow = {
  id: number; name: string; phone: string; email: string; joined: string; bookings: number; spent: number; lastVisit: string | null; isPlus: boolean; blocked: boolean;
};
export type CustomerDetail = CustomerRow & {
  wallet: number; plusUntil: string | null; invited: number; rating: number | null; lastOpened: string | null; addresses: string[]; jobs: BookingRow[];
  walletHistory: { amount: number; label: string; createdAt: string }[]; tickets: Ticket[]; alsoWorker: boolean;
};

export type WorkerStatus = 'pending' | 'approved' | 'rejected';
export type WorkerRow = {
  userId: number; name: string; phone: string; trades: string[]; status: WorkerStatus; online: boolean; pincode: string; joined: string;
  jobs: number; rating: number | null;
  earned: number | null; owed: number | null; // owed to Fixora; negative: we owe them. Both null for staff who don't see money
};
export type WorkerDetail = WorkerRow & {
  experienceYears: number; aadhaarLast4: string; travelKm: number; training: number; payTo: string; hasBank: boolean;
  helpers: { id: number; name: string; phone: string; status: WorkerStatus }[]; jobsList: BookingRow[];
  settlements: { amount: number; note: string; createdAt: string }[]; reviews: { code: string; rating: number; review: string; tags: string[]; date: string }[];
};

export type Me = { name: string; phone: string; areas: string[] };
export type StaffRow = { id: number; name: string; phone: string; areas: string[]; off: boolean; createdAt: string; userId: number | null; changes: number; lastChange: string | null };
export type Team = { owners: { name: string; contact: string }[]; staff: StaffRow[] };
export type SettingsRules = {
  visitFee: number; gstPercent: number; platformFeePercent: number; plusPercent: number; plusMax: number; plusPrice3m: number; plusPrice12m: number;
  referralReward: number; onlineCashback: number; companyName: string; companyAddress: string; companyGstin: string;
};
/** `recent` is about the jobs finished in the last 30 days. */
export type SettingsData = { rules: SettingsRules; recent: { jobs: number; itemTotal: number; withVisitFee: number } };

export type Cell = string | number | null;
export type ReportColumn = { label: string; kind: 'text' | 'day' | 'money' | 'number' | 'percent' | 'rating' };
export type ReportTable = { title: string; note: string; columns: ReportColumn[]; rows: Cell[][]; total: Cell[] | null };
export type Report = { tables: ReportTable[]; by: By | null; buckets: Bucket[] };

export type LogRow = { id: number; admin: string; action: string; link: string; createdAt: string };
export type Support = {
  helpers: { id: number; name: string; phone: string; worksWith: string; partnerId: number }[];
  tickets: (Ticket & { bookingCode: string | null; phone: string; name: string; userId: number; fromWorker: boolean })[];
  refunds: { ref: string; amount: number; status: string; providerPayment: string | null }[];
};

export type AdminService = {
  id: string; categorySlug: string; name: string; meta: string; durationLabel: string; price: number; strike: number | null; rating: number; reviews: number; // from customers; 0: none yet, the app says "New"
  popular: boolean; included: string[]; packages: { name: string; desc: string; price: number }[]; image: string | null; hidden: boolean;
  builtIn: boolean; // came with the app, which has a photo for it
  jobs: number;
};
export type AdminCategory = { slug: string; label: string; icon: string; tint: string; image: string | null; hidden: boolean; builtIn: boolean; workers: number };
export type Rules = { visitFee: number; gstPercent: number; platformFeePercent: number };
export type CatalogData = { categories: AdminCategory[]; services: AdminService[]; rules: Rules };

export type AdminOffer = {
  code: string; title: string; detail: string; percent: number | null; maxOff: number | null; amount: number | null; minSpend: number; categorySlug: string | null;
  firstBooking: boolean; perCustomer: number | null; totalUses: number | null; startsOn: string | null; endsOn: string | null; listed: boolean;
  state: 'running' | 'planned' | 'paused' | 'ended' | 'used_up';
  uses: number; jobs: number; // finished ones, and their money (null for staff who don't see it)
  given: number | null; sales: number | null; income: number | null;
};

/** The app's home page: fixora-backend/app/schemas/home.py. `photo` is a name, a path, or null for the photo of what the card opens. */
export type Greeting = { line1: string; line2: string; note: string; scene: 'fireworks' | 'lamps' | 'sun' | 'rain'; startsOn: string | null; endsOn: string | null };
export type HomeCard = { label: string; photo: string | null; link: string };
export type Slide = {
  eyebrow: string; title: string; note: string; cta: string; photo: string | null; color: string; link: string; coupon: string | null; startsOn: string | null; endsOn: string | null;
};
export type BigCard = { title: string; note: string; detail: string; photo: string | null; service: string };
/** Which of these a section has depends on its kind. */
export type HomeContent = { own?: Greeting | null; cards?: (HomeCard | BigCard)[]; slides?: Slide[]; look?: 'shelf' | 'tiles'; category?: string | null; ids?: string[] };
export type AdminSection = { id: string; kind: string; title: string; note: string; content: HomeContent; hidden: boolean };
