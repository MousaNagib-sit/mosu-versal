export type Lang = "ar" | "en";

export type Bi = { ar: string; en: string };

export type WorkCategory =
  | "stories"
  | "narrative"
  | "children"
  | "theater"
  | "studies"
  | "research";

export type ImageFrame = {
  x: number;
  y: number;
  scale: number;
  fit?: "cover" | "contain";
};

export type HeroOverlay = {
  visible: boolean;
  opacity?: number;
  badge: Bi;
  title: Bi;
  subtitle: Bi;
};

export type HeroSlide = {
  src: string;
  alt: Bi;
  frame?: ImageFrame;
  badge?: Bi;
  title?: Bi;
  subtitle?: Bi;
};

export type HomeStat = {
  n: Bi;
  l: Bi;
};

export type HomeSectionCopy = {
  eyebrow: Bi;
  title: Bi;
  body: Bi;
  image?: string;
  imageFrame?: ImageFrame;
};

export type SocialLink = {
  id: string;
  title: Bi;
  href: string;
};

export type Work = {
  slug: string;
  year: number;
  category: WorkCategory;
  featured?: boolean;
  title: Bi;
  publisher: Bi;
  blurb: Bi;
  href?: string;
  /** Cover image URL (absolute or /public path) */
  cover?: string;
  coverFrame?: ImageFrame;
  /** Direct download URL when a digital copy is available */
  downloadUrl?: string;
  /** Price for purchase request (no online payment on site) */
  price?: number;
  /** Currency code, default EGP */
  currency?: string;
  /** External buy / publisher link */
  buyUrl?: string;
};

export type Article = {
  slug: string;
  year: number;
  kind: "venue" | "archive";
  title: Bi;
  outlet: Bi;
  excerpt: Bi;
  body: Bi[];
  href?: string;
};

export type Gathering = {
  slug: string;
  year: number;
  title: Bi;
  place: Bi;
  summary: Bi;
  image?: string;
  showImage?: boolean;
  imageFrame?: ImageFrame;
};

export type Service = {
  slug: string;
  title: Bi;
  summary: Bi;
  firstConsultationFee?: number;
  currency?: string;
};

export type Award = { year: number; title: Bi };

export type EducationItem = { year: string; title: Bi; detail: Bi };

export type AskSectionConfig = {
  badge: Bi;
  title: Bi;
  subtitle: Bi;
  prompts: { ar: string[]; en: string[] };
};

export type SeoConfig = {
  metaTitle: Bi;
  titleTemplate: Bi;
  metaDescription: Bi;
  keywords: { ar: string[]; en: string[] };
  robots: "index, follow" | "index, nofollow" | "noindex, follow" | "noindex, nofollow";
  canonicalUrl: string;
  googleSiteVerification: string;
  schema: {
    enabled: boolean;
    personName: Bi;
    jobTitle: Bi;
    locality: Bi;
    country: Bi;
    knowsAbout: { ar: string[]; en: string[] };
  };
};

export type ThemeColors = {
  primary: string;
  secondary: string;
  canvas: string;
  paper: string;
  ink: string;
  muted: string;
  line: string;
};

export type BrandIdentity = {
  siteName: Bi;
  siteBadge: Bi;
  siteTagline: Bi;
  headerLabel: Bi;
  footerNote: Bi;
  ogImage: string;
  ogImageAlt: Bi;
  ogTitle: Bi;
  ogDescription: Bi;
  twitterCard: "summary_large_image" | "summary";
  fbAppId?: string;
  favicon: string;
  appleTouchIcon: string;
  logoUrl?: string;
  showLogoInHeader?: boolean;
  colors: ThemeColors;
  themeColor?: string;
  cardRadius: "rounded" | "classic" | "sharp";
};

export type SiteOverride = {
  intro?: Bi;
  portrait?: string;
  portraitFrame?: ImageFrame;
  heroSlides?: HeroSlide[];
  heroOverlay?: HeroOverlay;
  homeStats?: HomeStat[];
  officeSection?: HomeSectionCopy;
  centerSection?: HomeSectionCopy;
  aboutTitle?: Bi;
  aboutBio?: Bi;
  aboutPhotos?: HeroSlide[];
  education?: EducationItem[];
  roles?: Bi[];
  awards?: Award[];
  gatheringsSideImage?: string;
  gatheringsSideImageFrame?: ImageFrame;
  showGatheringsSideImage?: boolean;
  consultationEmail?: string;
  socials?: SocialLink[];
  works?: Work[];
  articles?: Article[];
  gatherings?: Gathering[];
  services?: Service[];
  askSection?: AskSectionConfig;
  archiveFacts?: string;
  seo?: Partial<SeoConfig>;
  brand?: Partial<BrandIdentity>;
};

export const categories: { id: WorkCategory; title: Bi }[] = [
  { id: "stories", title: { ar: "مجموعات قصصية", en: "Story collections" } },
  { id: "narrative", title: { ar: "أعمال سردية", en: "Narrative books" } },
  { id: "children", title: { ar: "أدب الطفل", en: "Children" } },
  { id: "theater", title: { ar: "مسرح", en: "Theatre" } },
  { id: "studies", title: { ar: "دراسات اجتماعية", en: "Social studies" } },
  { id: "research", title: { ar: "بحوث ورسائل", en: "Research" } },
];

export const socials: { id: string; title: Bi; href: string }[] = [
  {
    id: "facebook",
    title: { ar: "فيسبوك", en: "Facebook" },
    href: "https://web.facebook.com/drmoussa.moussa",
  },
  {
    id: "instagram",
    title: { ar: "إنستغرام", en: "Instagram" },
    href: "https://www.instagram.com/dr_moussa1/",
  },
  {
    id: "x",
    title: { ar: "إكس", en: "X" },
    href: "https://x.com/moussanaguib",
  },
  {
    id: "wiki",
    title: { ar: "ويكيبيديا", en: "Wikipedia" },
    href: "https://ar.wikipedia.org/wiki/%D9%85%D9%88%D8%B3%D9%89_%D9%86%D8%AC%D9%8A%D8%A8_%D9%85%D9%88%D8%B3%D9%89",
  },
  {
    id: "diwan",
    title: { ar: "ديوان العرب", en: "Diwan al-Arab" },
    href: "https://www.diwanalarab.com/%D9%85%D9%88%D8%B3%D9%89-%D9%86%D8%AC%D9%8A%D8%A8-%D9%85%D9%88%D8%B3%D9%89_",
  },
  {
    id: "books",
    title: { ar: "كتاب الاضطرابات السلوكية", en: "Behavioral Disorders" },
    href: "https://play.google.com/store/books/details/%D8%AF_%D9%85%D9%88%D8%B3%D9%89_%D9%86%D8%AC%D9%8A%D8%A8_%D9%85%D9%88%D8%B3%D9%89_%D8%A7%D9%84%D8%A7%D8%B6%D8%B7%D8%B1%D8%A7%D8%A8%D8%A7%D8%AA_%D8%A7%D9%84%D8%B3%D9%84%D9%88%D9%83%D9%8A%D8%A9?id=2W9LDwAAQBAJ&hl=ar",
  },
];

const b = (ar: string, en: string): Bi => ({ ar, en });

export const seedIntro: Bi = b(
  "قاص وروائي مصري، وباحث في الخدمة الاجتماعية. يكتب القصة منذ مطلع التسعينيات، ويشتغل على الطفولة والأسرة والتأهيل، من مطاي في المنيا إلى قوائم النشر العربية.",
  "An Egyptian storyteller, novelist, and social-work scholar. He has written fiction since the early 1990s, and works on childhood, family, and rehabilitation — from Matay in Minya into Arabic publishing lists.",
);

export const seedWorks: Work[] = [
  {
    slug: "hikayat-al-zaman",
    year: 1994,
    category: "stories",
    featured: true,
    title: b("حكايات الزمن البريء", "Tales of Innocent Time"),
    publisher: b("الجمعية المصرية لرعاية المواهب، القاهرة", "Egyptian Association for the Care of Talents, Cairo"),
    blurb: b(
      "أول مجموعة قصصية منشورة، بعد فوزه بمسابقة الجمعية نفسها في العام ذاته.",
      "His first published story collection, the same year he won the association’s short-story prize.",
    ),
  },
  {
    slug: "ajnihat-al-buh",
    year: 2000,
    category: "stories",
    title: b("أجنحة البوح", "Wings of Confession"),
    publisher: b("سلسلة كتاب الجيل الجديد، القاهرة", "New Generation Book series, Cairo"),
    blurb: b(
      "مجموعة قصصية مشتركة ضمن سلسلة جماعة الجيل الجديد.",
      "A shared story collection in the New Generation group series.",
    ),
  },
  {
    slug: "yaktubun-al-nahr",
    year: 2001,
    category: "stories",
    title: b("إنهم يكتبون النهر", "They Write the River"),
    publisher: b("سلسلة كتاب عكاظ، نادي أدب مطاي", "Okaz Book series, Matay Literary Club"),
    blurb: b(
      "كتاب مشترك صدر عن نادي أدب مطاي في المنيا.",
      "A shared book issued by the Matay literary club in Minya.",
    ),
  },
  {
    slug: "wahdi-ahtafi",
    year: 2001,
    category: "stories",
    title: b("وحدي أحتفي بمماتي", "I Celebrate My Death Alone"),
    publisher: b("سلسلة كتاب نفرتيتي، فرع ثقافة المنيا", "Nefertiti Book series, Minya Culture branch"),
    blurb: b(
      "مجموعة قصصية صدرت عن فرع ثقافة المنيا.",
      "A story collection published by the Minya culture branch.",
    ),
  },
  {
    slug: "al-samaka",
    year: 2005,
    category: "stories",
    featured: true,
    title: b("السمكة الحائرة", "The Perplexed Fish"),
    publisher: b(
      "قصور الثقافة، القاهرة 2005 — ثم اتحاد الكتاب العرب، دمشق",
      "Culture Palaces, Cairo 2005 — then the Arab Writers Union, Damascus",
    ),
    blurb: b(
      "من أعماله التي تنقلت بين طبعة مصرية وطبعة ثانية عن اتحاد الكتاب العرب في دمشق.",
      "A book that moved from an Egyptian edition to a second edition by the Arab Writers Union in Damascus.",
    ),
  },
  {
    slug: "sidi-al-marakibi",
    year: 2006,
    category: "stories",
    title: b("مولد سيدي المراكبي", "The Mawlid of Sidi al-Marakibi"),
    publisher: b("كتاب الفائزون، مؤسسة أخبار اليوم", "The Winners series, Akhbar al-Youm"),
    blurb: b(
      "صدر ضمن سلسلة الفائزين في مسابقة مؤسسة أخبار اليوم.",
      "Published in the winners’ series of the Akhbar al-Youm competition.",
    ),
  },
  {
    slug: "kitab-al-janubi",
    year: 2006,
    category: "stories",
    title: b("كتاب الجنوبي", "The Southerner’s Book"),
    publisher: b("فرع ثقافة المنيا", "Minya Culture branch"),
    blurb: b("إصدار عن فرع ثقافة المنيا.", "An edition from the Minya culture branch."),
  },
  {
    slug: "qalb-al-tahira",
    year: 2008,
    category: "narrative",
    featured: true,
    title: b("قلب الطاهرة", "Heart of the Pure"),
    publisher: b("دار العين، القاهرة", "Dar al-Ayn, Cairo"),
    blurb: b(
      "كتاب سردي صدر عن دار العين بعد مجموعاته القصصية الأولى.",
      "A narrative book from Dar al-Ayn, after his early story collections.",
    ),
  },
  {
    slug: "lahm-al-banat",
    year: 2010,
    category: "narrative",
    title: b("لحم البنات", "Lahmat al-Banat"),
    publisher: b("دار مير، الإسكندرية", "Dar Mir, Alexandria"),
    blurb: b("عمل سردي صدر في الإسكندرية عام 2010.", "A narrative work published in Alexandria in 2010."),
    cover: "/covers/lahm-al-banat.jpg",
  },
  {
    slug: "shahd-al-ghawaya",
    year: 2010,
    category: "narrative",
    title: b("شهد الغواية", "The Honey of Temptation"),
    publisher: b("نشر أدبي، 2010", "Literary publication, 2010"),
    blurb: b(
      "يُدرج ضمن أعماله السردية المنشورة عام 2010.",
      "Listed among his narrative books published in 2010.",
    ),
  },
  {
    slug: "hur-malak",
    year: 2010,
    category: "narrative",
    title: b("حور ملاك", "Hoor Malak"),
    publisher: b("دار الكلمة نغم، القاهرة", "Dar al-Kalima Nagham, Cairo"),
    blurb: b("كتاب صدر عن دار الكلمة نغم في القاهرة.", "Published by Dar al-Kalima Nagham in Cairo."),
  },
  {
    slug: "sirr-al-itiraf",
    year: 2012,
    category: "stories",
    featured: true,
    title: b("سر الاعتراف", "The Secret of Confession"),
    publisher: b("دار وعد، القاهرة — مسابقة عماد علي قطري", "Dar Waad, Cairo — Emad Ali Qatari prize"),
    blurb: b(
      "مجموعة فازت بمسابقة الشاعر عماد علي قطري وصدرت عن دار وعد.",
      "A collection that won the Emad Ali Qatari prize and was issued by Dar Waad.",
    ),
  },
  {
    slug: "rasail-al-hubb",
    year: 2014,
    category: "narrative",
    title: b("رسائل الحب", "Love Letters"),
    publisher: b("نشر أدبي، 2014", "Literary publication, 2014"),
    blurb: b("كتاب سردي ضمن قائمة عام 2014.", "A narrative title on his 2014 list."),
  },
  {
    slug: "itizal",
    year: 2019,
    category: "narrative",
    title: b("اعتزال بائعة الهوى", "A Courtesan’s Withdrawal"),
    publisher: b("نشر أدبي، 2019", "Literary publication, 2019"),
    blurb: b("من أعماله السردية المتأخرة.", "One of his later narrative books."),
    cover: "/covers/itizal.jpg",
  },
  {
    slug: "marasim",
    year: 2021,
    category: "stories",
    title: b("مراسم استقبال", "Reception Rites"),
    publisher: b("مجموعة قصصية، 2021", "Story collection, 2021"),
    blurb: b("مجموعة قصصية صدرت عام 2021.", "A story collection published in 2021."),
  },
  {
    slug: "al-tifl-al-mawhub",
    year: 2010,
    category: "studies",
    title: b("الطفل الموهوب", "The Gifted Child"),
    publisher: b("دراسة، 2010", "Study, 2010"),
    blurb: b(
      "حلقة مبكرة بين شغله الأدبي واهتمامه برعاية الموهبة.",
      "An early link between his fiction and his work on gifted children.",
    ),
    cover: "/covers/al-tifl-al-mawhub.jpg",
  },
  {
    slug: "mishmish",
    year: 2020,
    category: "children",
    title: b("مشمش والبحيرة", "Mishmish and the Lake"),
    publisher: b("أدب طفل، 2020", "Children’s book, 2020"),
    blurb: b("قصة للأطفال صدرت عام 2020.", "A children’s story published in 2020."),
    cover: "/covers/mishmish.jpg",
  },
  {
    slug: "sanabil",
    year: 2020,
    category: "children",
    title: b("سنابل الأمل", "Ears of Hope"),
    publisher: b("مجموعة قصصية للأطفال، 2020", "Children’s stories, 2020"),
    blurb: b("مجموعة قصصية موجهة للأطفال.", "A story collection written for children."),
  },
  {
    slug: "liman-al-samaka",
    year: 2021,
    category: "children",
    title: b("لمن تكون السمكة؟", "Whose Fish Is It?"),
    publisher: b("قصص أطفال، 2021", "Children’s stories, 2021"),
    blurb: b("مجموعة قصصية للأطفال صدرت عام 2021.", "A children’s collection published in 2021."),
  },
  {
    slug: "wajh-karim",
    year: 2021,
    category: "theater",
    title: b("وجه كريم", "A Generous Face"),
    publisher: b("مسرحية للأطفال، 2021", "A play for children, 2021"),
    blurb: b(
      "نص مسرحي للأطفال، في امتداد جائزته التشجيعية المبكرة في التأليف المسرحي.",
      "A play for children, continuing an early encouragement prize in playwriting.",
    ),
    cover: "/covers/wajh-karim.jpg",
  },
  {
    slug: "al-qadi",
    year: 2013,
    category: "theater",
    title: b("القاضي العادل", "The Just Judge"),
    publisher: b("نص، 2013", "A text, 2013"),
    blurb: b("عنوان مدرج في قائمة مؤلفاته عام 2013.", "A title listed among his 2013 books."),
    cover: "/covers/al-qadi.jpg",
  },
  {
    slug: "mushkilat-2012",
    year: 2012,
    category: "studies",
    title: b("مشكلات الأطفال: المرض والعلاج", "Children’s Problems: Illness and Care"),
    publisher: b("دراسة تطبيقية، 2012", "Applied study, 2012"),
    blurb: b("كتاب في مشكلات الطفولة من زاوية الخدمة الاجتماعية.", "A social-work book on problems of childhood."),
  },
  {
    slug: "idtirabat",
    year: 2016,
    category: "studies",
    title: b("الاضطرابات السلوكية", "Behavioral Disorders"),
    publisher: b("2016 — متاح على كتب غوغل", "2016 — available on Google Books"),
    blurb: b(
      "مرجع في الاضطرابات السلوكية، وهو من كتبه المتاحة رقمياً.",
      "A reference on behavioral disorders, and one of his books available digitally.",
    ),
    cover: "/covers/idtirabat.jpg",
    href: "https://play.google.com/store/books/details/%D8%AF_%D9%85%D9%88%D8%B3%D9%89_%D9%86%D8%AC%D9%8A%D8%A8_%D9%85%D9%88%D8%B3%D9%89_%D8%A7%D9%84%D8%A7%D8%B6%D8%B7%D8%B1%D8%A7%D8%A8%D8%A7%D8%AA_%D8%A7%D9%84%D8%B3%D9%84%D9%88%D9%83%D9%8A%D8%A9?id=2W9LDwAAQBAJ&hl=ar",
    downloadUrl: "https://play.google.com/store/books/details/%D8%AF_%D9%85%D9%88%D8%B3%D9%89_%D9%86%D8%AC%D9%8A%D8%A8_%D9%85%D9%88%D8%B3%D9%89_%D8%A7%D9%84%D8%A7%D8%B6%D8%B7%D8%B1%D8%A7%D8%A8%D8%A7%D8%AA_%D8%A7%D9%84%D8%B3%D9%84%D9%88%D9%83%D9%8A%D8%A9?id=2W9LDwAAQBAJ&hl=ar",
    price: 120,
    currency: "EGP",
  },
  {
    slug: "sulukiya-2016",
    year: 2016,
    category: "studies",
    title: b("المشكلات السلوكية للأطفال", "Children’s Behavioral Problems"),
    publisher: b("2016", "2016"),
    blurb: b("دليل مبكر في المشكلات السلوكية للطفل.", "An earlier guide to children’s behavioral problems."),
    cover: "/covers/sulukiya-2016.jpg",
  },
  {
    slug: "dalil-al-usra",
    year: 2016,
    category: "studies",
    title: b("دليل الأسرة لتنمية قدرات طفل الروضة", "A Family Guide for the Kindergarten Child"),
    publisher: b("2016", "2016"),
    blurb: b("دليل عملي موجه إلى الأسرة في مرحلة الروضة.", "A practical family guide for the kindergarten years."),
    cover: "/covers/dalil-al-usra.jpg",
  },
  {
    slug: "taahil",
    year: 2016,
    category: "studies",
    title: b("التأهيل الاجتماعي لأسر المسجونين", "Social Rehabilitation of Prisoners’ Families"),
    publisher: b("2016", "2016"),
    blurb: b(
      "يمتد من رسالة الدكتوراه عن أسرة سجين الثأر إلى كتاب موجه للممارسة.",
      "Extends his doctoral work on the family of a revenge-cycle prisoner into a practice book.",
    ),
    cover: "/covers/taahil.jpg",
  },
  {
    slug: "asalib",
    year: 2019,
    category: "studies",
    title: b("أساليب المعاملة الوالدية للأطفال الموهوبين", "Parenting Styles with Gifted Children"),
    publisher: b("2019 — أصلها رسالة الماجستير 2003", "2019 — from the 2003 master’s thesis"),
    blurb: b(
      "نشرة موسعة لرسالته عن المعاملة الوالدية في مركز سوزان مبارك الاستكشافي للعلوم.",
      "An expanded publication of his thesis on parenting at the Suzanne Mubarak Exploratory Science Center.",
    ),
    cover: "/covers/asalib.jpg",
  },
  {
    slug: "zawaj",
    year: 2020,
    category: "studies",
    title: b("الزواج المبكر", "Early Marriage"),
    publisher: b("دراسة تحليلية، 2020", "Analytical study, 2020"),
    blurb: b(
      "دراسة في اتجاهات فتيات الريف نحو الزواج المبكر.",
      "A study of rural girls’ attitudes toward early marriage.",
    ),
    cover: "/covers/zawaj.jpg",
  },
  {
    slug: "mawhiba",
    year: 2020,
    category: "studies",
    title: b("الموهبة والإبداع عند ذوي الاحتياجات الخاصة", "Giftedness among People with Special Needs"),
    publisher: b("كتاب أكاديمي، 2020", "Academic book, 2020"),
    blurb: b("يعالج الموهبة خارج الصورة النمطية للقدرة الواحدة.", "On giftedness beyond a single stereotype of ability."),
  },
  {
    slug: "dalil-al-aba",
    year: 2021,
    category: "studies",
    title: b("المشكلات السلوكية للأطفال: دليل الآباء والمعلمين", "A Guide for Parents and Teachers"),
    publisher: b("2021", "2021"),
    blurb: b("دليل ميداني للآباء والمعلمين.", "A field guide for parents and teachers."),
    cover: "/covers/dalil-al-aba.jpg",
  },
  {
    slug: "tawahhud",
    year: 2021,
    category: "studies",
    title: b("الطفل التوحدي من الفهم إلى محاولات العلاج", "The Autistic Child: From Understanding toward Care"),
    publisher: b("2021", "2021"),
    blurb: b(
      "كتاب يضع الفهم قبل الوصفة، في سلسلة اهتمامه بالاحتياجات الخاصة.",
      "A book that puts understanding before prescription, in his work on special needs.",
    ),
    cover: "/covers/tawahhud.jpg",
  },
  {
    slug: "majistir",
    year: 2003,
    category: "research",
    title: b("رسالة الماجستير: أساليب المعاملة الوالدية", "Master’s thesis: parenting gifted children"),
    publisher: b("خدمة الفرد، جامعة حلوان", "Casework, Helwan University"),
    blurb: b(
      "نوقشت بجامعة حلوان مع التوصية بالتداول بين الجامعات. طُبقت على إدارة رعاية الموهوبين بمركز سوزان مبارك الاستكشافي.",
      "Defended at Helwan University with a recommendation for circulation. Applied at the gifted-care department of the Suzanne Mubarak Exploratory Center.",
    ),
  },
  {
    slug: "dukturah",
    year: 2011,
    category: "research",
    title: b("رسالة الدكتوراه: تأهيل أسرة سجين الثأر", "Doctorate: rehabilitating a revenge-prisoner’s family"),
    publisher: b("جامعة الفيوم — امتياز مع مرتبة الشرف الأولى", "Fayoum University — highest honors"),
    blurb: b(
      "«العلاقة بين ممارسة خدمة الفرد والتأهيل الاجتماعي لأسرة سجين الأخذ بالثأر بعد الإفراج عنه».",
      "On casework and the social rehabilitation of a revenge-cycle prisoner’s family after release.",
    ),
    cover: "/covers/dukturah.jpg",
  },
  {
    slug: "mubadarat",
    year: 2020,
    category: "research",
    title: b("المبادرات المجتمعية وقيم المواطنة", "Community initiatives and citizenship"),
    publisher: b("بحث في الطلاب المعوقين حركياً بالمرحلة الثانوية", "A study of physically disabled secondary students"),
    blurb: b(
      "دور المبادرات المجتمعية في تنمية قيم المواطنة لدى عينة من الطلاب المعوقين حركياً.",
      "The role of community initiatives in citizenship values among physically disabled secondary students.",
    ),
  },
  {
    slug: "asra",
    year: 2018,
    category: "research",
    title: b("الأسرى الفلسطينيون: تصور من الخدمة الاجتماعية", "Palestinian prisoners: a social-work proposal"),
    publisher: b("دراسة على أسرى محررين في الضفة الغربية", "A study of released prisoners in the West Bank"),
    blurb: b(
      "المشكلات الاجتماعية والنفسية المترتبة على التعذيب، وتصور مقترح للمواجهة.",
      "Social and psychological problems after torture, and a proposed response.",
    ),
  },
];

export const seedArticles: Article[] = [
  {
    slug: "ahwal-al-qadar",
    year: 2007,
    kind: "venue",
    title: b("أحوال القدر", "States of Fate"),
    outlet: b("ديوان العرب", "Diwan al-Arab"),
    excerpt: b(
      "نص منشور باسمه على ديوان العرب في سبتمبر 2007، ضمن حضوره المبكر في الصحافة الثقافية الإلكترونية.",
      "A text published under his name on Diwan al-Arab in September 2007, part of his early presence in online cultural journalism.",
    ),
    body: [
      b(
        "لا يعيد هذا الأرشيف نشر النص كاملاً. البطاقة هنا دليل إلى المنشور الأصلي، حتى يبقى الكلام للكاتب في مكانه.",
        "This archive does not reprint the full text. The card is a pointer to the original, so the writing stays with its author.",
      ),
      b(
        "نُشرت أعماله أيضاً في الأهرام المسائي، أخبار الأدب، مجلة إبداع، القاهرة، المجلة العربية، الكويت، الوطن السعودية، الراية القطرية، ومجلات وجرائد للجاليات العربية.",
        "His work also appeared in Al-Ahram al-Masai, Akhbar al-Adab, Ibdaa, Al-Qahira, Al-Majalla al-Arabiya, Al-Kuwait, Al-Watan in Saudi Arabia, Al-Raya in Qatar, and papers of Arab communities abroad.",
      ),
    ],
    href: "https://www.diwanalarab.com/%D8%A3%D8%AD%D9%88%D8%A7%D9%84-%D8%A7%D9%84%D9%82%D8%AF%D8%B1",
  },
  {
    slug: "saaid-yaktub",
    year: 2001,
    kind: "archive",
    title: b("الصعيد الذي يكتب", "Upper Egypt, writing"),
    outlet: b("مادة الأرشيف", "Archive essay"),
    excerpt: b(
      "من مطاي خرجت مجموعاته الأولى: نادي الأدب، فرع الثقافة، وسلسلة نفرتيتي. المكان هنا ليس ديكوراً.",
      "His first collections came out of Matay: the literary club, the culture branch, the Nefertiti series. Place is not scenery.",
    ),
    body: [
      b(
        "وُلد موسى نجيب موسى معوض في 17 يوليو 1971. اقترنت سيرته المنشورة بمطاي في المنيا: نادي الأدب، النشاط الثقافي في النادي الرياضي، ومدرسة مطاي الثانوية الصناعية حيث عمل أخصائياً اجتماعياً خبيراً.",
        "Moussa Naguib Moussa Moawad was born on 17 July 1971. Published biographies tie him to Matay in Minya: the literary club, cultural work at the sports club, and Matay Industrial Secondary School, where he served as an expert social worker.",
      ),
      b(
        "مجموعات مثل «إنهم يكتبون النهر» و«وحدي أحتفي بمماتي» و«كتاب الجنوبي» صدرت من هذا المحيط، قبل أن تنتقل كتب لاحقة إلى القاهرة ودمشق.",
        "Collections such as They Write the River, I Celebrate My Death Alone, and The Southerner’s Book came from that circle, before later books moved through Cairo and Damascus.",
      ),
      b(
        "هذه صفحة تعريف من الأرشيف، لا مقالة منسوبة إلى الكاتب.",
        "This is an archive introduction, not an essay attributed to the writer.",
      ),
    ],
  },
  {
    slug: "adab-wa-khidma",
    year: 2011,
    kind: "archive",
    title: b("الخدمة الاجتماعية بوصفها أدباً مجاوراً", "Social work beside literature"),
    outlet: b("مادة الأرشيف", "Archive essay"),
    excerpt: b(
      "بكالوريوس القاهرة فرع الفيوم، دبلومان، ماجستير حلوان، ثم دكتوراه الفيوم بامتياز مع مرتبة الشرف الأولى.",
      "A Cairo University (Fayoum) bachelor’s, two diplomas, a Helwan master’s, then a Fayoum doctorate with highest honors.",
    ),
    body: [
      b(
        "درس الخدمة الاجتماعية، ثم سياسات السكان في آداب المنيا، ثم رعاية الشباب في حلوان. الماجستير عام 2003 عن أساليب المعاملة الوالدية للأطفال الموهوبين. الدكتوراه عام 2011 عن التأهيل الاجتماعي لأسرة سجين الأخذ بالثأر بعد الإفراج.",
        "He studied social work, then population policy at Minya’s faculty of arts, then youth care at Helwan. The 2003 master’s examined parenting styles with gifted children. The 2011 doctorate examined social rehabilitation of a revenge-prisoner’s family after release.",
      ),
      b(
        "لهذا تنقسم مكتبته بين مجموعات قصصية وكتب للطفل، وبين أدلة للأسرة والمعلمين في السلوك والموهبة والتوحد والزواج المبكر.",
        "That is why his shelf splits between story collections and children’s books, and guides for families and teachers on behavior, giftedness, autism, and early marriage.",
      ),
      b(
        "أسس مركز الدكتور موسى نجيب موسى للاستشارات الأسرية والخدمات التأهيلية، ورأس فريق عمل للتنمية المتكاملة، وأدار قناة للأسرة والطفل.",
        "He founded the Dr. Moussa Naguib Moussa Center for family consultation and rehabilitation, led an integrated-development team, and ran a family-and-child channel.",
      ),
    ],
  },
  {
    slug: "al-tifl-fi-al-kutub",
    year: 2021,
    kind: "archive",
    title: b("الطفل في الرف وفي العيادة", "The child on the shelf and in the clinic"),
    outlet: b("مادة الأرشيف", "Archive essay"),
    excerpt: b(
      "من «مشمش والبحيرة» و«سنابل الأمل» إلى أدلة السلوك وكتاب الطفل التوحدي.",
      "From Mishmish and the Lake and Ears of Hope to behavior guides and the book on the autistic child.",
    ),
    body: [
      b(
        "أدب الطفل عنده ليس هامشاً على القصة. إلى جوار «مشمش والبحيرة» و«سنابل الأمل» و«لمن تكون السمكة؟» توجد مسرحية «وجه كريم»، وبعدها سلسلة دراسات للآباء والمعلمين.",
        "Children’s literature is not a margin on his fiction. Beside Mishmish and the Lake, Ears of Hope, and Whose Fish Is It? sits the play A Generous Face, then a run of studies for parents and teachers.",
      ),
      b(
        "شارك في تنظيم مؤتمرات للتربية الخاصة، منها المؤتمر العلمي الدولي الأول عام 2019، ومؤتمر ذوي الاحتياجات الخاصة وثورة التكنولوجيا في نوفمبر 2020.",
        "He helped organize special-education conferences, including the first international scientific conference in 2019 and the November 2020 meeting on special needs and the technology revolution.",
      ),
      b(
        "أُذيع بعض أعماله في الإذاعة والتلفزيون المصري وفي الـ BBC، وكتب عنه نقاد منهم مدحت أبو بكر وجمال نجيب التلاوي وحسان العوض.",
        "Some of his work was broadcast on Egyptian radio and television and on the BBC. Critics who wrote on him include Medhat Abu Bakr, Gamal Naguib al-Tilawi, and Hassan al-Awad.",
      ),
    ],
  },
  {
    slug: "diwan-lahad",
    year: 2007,
    kind: "venue",
    title: b("اللحاد", "The Grave-digger"),
    outlet: b("ديوان العرب", "Diwan al-Arab"),
    excerpt: b(
      "قصة قصيرة منشورة على ديوان العرب، ضمن سلسلة نصوصه المبكرة على المنصة.",
      "A short story published on Diwan al-Arab among his early texts on the platform.",
    ),
    body: [
      b(
        "البطاقة توجه إلى النص الأصلي على ديوان العرب دون إعادة نشره هنا.",
        "This card points to the original text on Diwan al-Arab without reprinting it here.",
      ),
    ],
    href: "https://www.diwanalarab.com/%D8%A7%D9%84%D9%84%D8%AD%D8%A7%D8%AF",
  },
  {
    slug: "diwan-ughniya",
    year: 2007,
    kind: "venue",
    title: b("أغنية للصباح الآتي", "A Song for the Coming Morning"),
    outlet: b("ديوان العرب", "Diwan al-Arab"),
    excerpt: b(
      "نص قصصي منشور باسمه على ديوان العرب في يوليو 2007.",
      "A narrative text published under his name on Diwan al-Arab in July 2007.",
    ),
    body: [
      b(
        "الرابط يقود إلى الصفحة الأصلية على ديوان العرب.",
        "The link leads to the original page on Diwan al-Arab.",
      ),
    ],
    href: "https://www.diwanalarab.com/%D8%A3%D8%BA%D9%86%D9%8A%D8%A9-%D9%84%D9%84%D8%B5%D8%A8%D8%A7%D8%AD-%D8%A7%D9%84%D8%A2%D8%AA%D9%8A",
  },
  {
    slug: "wiki-moussa",
    year: 2020,
    kind: "venue",
    title: b("موسى نجيب موسى — ويكيبيديا", "Moussa Naguib Moussa — Wikipedia"),
    outlet: b("ويكيبيديا العربية", "Arabic Wikipedia"),
    excerpt: b(
      "صفحة السيرة على ويكيبيديا العربية: مولده، مؤلفاته، وجوائزه.",
      "The biography page on Arabic Wikipedia: birth, works, and awards.",
    ),
    body: [
      b(
        "مرجع عام للسيرة المطبوعة والمنشورة. يُحدَّث من مصادر مستقلة.",
        "A public reference for the printed and published biography. Updated from independent sources.",
      ),
    ],
    href: "https://ar.wikipedia.org/wiki/%D9%85%D9%88%D8%B3%D9%89_%D9%86%D8%AC%D9%8A%D8%A8_%D9%85%D9%88%D8%B3%D9%89_%D9%85%D8%B9%D9%88%D8%B6",
  },
  {
    slug: "altibrah-author",
    year: 2020,
    kind: "venue",
    title: b("صفحة المؤلف على التبرة", "Author page on Al-Tibrah"),
    outlet: b("التبرة", "Al-Tibrah"),
    excerpt: b(
      "ملف المؤلف على منصة التبرة مع قائمة الإصدارات.",
      "The author profile on Al-Tibrah with a list of publications.",
    ),
    body: [
      b(
        "منصة كتب تعرض بيانات المؤلف وإصداراته دون أن يعيد هذا الأرشيف نشر النصوص.",
        "A books platform that lists the author and titles; this archive does not reprint the texts.",
      ),
    ],
    href: "https://altibrah.ae/author/%D9%85%D9%88%D8%B3%D9%89-%D9%86%D8%AC%D9%8A%D8%A8-%D9%85%D9%88%D8%B3%D9%89",
  },
  {
    slug: "afaq-horra-bio",
    year: 2020,
    kind: "venue",
    title: b("السيرة الذاتية والأدبية", "Literary and personal biography"),
    outlet: b("آفاق حرة للثقافة", "Afaq Horra"),
    excerpt: b(
      "نص سيرة منشور على آفاق حرة يستعرض الإصدارات والمسيرة.",
      "A biography published on Afaq Horra reviewing his publications and career.",
    ),
    body: [
      b(
        "الرابط يقود إلى المقال الكامل على الموقع الأصلي.",
        "The link leads to the full article on the original site.",
      ),
    ],
    href: "https://afaqhorra.com/%d8%a7%d9%84%d8%a5%d8%b5%d8%af%d8%a7%d8%b1-%d8%8c%d9%85%d9%82%d9%81%d9%84-%d9%85%d9%86-%d8%af%d9%84%d9%8a%d9%84-%d8%a2%d9%81%d8%a7%d9%82-%d8%ad%d9%8f%d8%b1%d8%a9-%d8%a7%d9%84/%d8%a7%d9%84%d8%b3%d9%8a%d8%b1%d8%a9-%d8%a7%d9%84%d8%b0%d8%a7%d8%aa%d9%8a%d8%a9-%d9%88%d8%a7%d9%84%d8%a3%d8%af%d8%a8%d9%8a%d8%a9-%d9%84%d9%84%d9%83%d8%a7%d8%aa%d8%a8-%d8%a7%d9%84%d9%85%d8%b5%d8%b1-5/",
  },
  {
    slug: "arabworldbooks",
    year: 2020,
    kind: "venue",
    title: b("Moussa Naguib على Arab World Books", "Moussa Naguib on Arab World Books"),
    outlet: b("Arab World Books", "Arab World Books"),
    excerpt: b(
      "صفحة المؤلف بالإنجليزية مع قائمة الإصدارات.",
      "English author page with a list of publications.",
    ),
    body: [
      b(
        "مرجع خارجي باللغة الإنجليزية.",
        "An external English-language reference.",
      ),
    ],
    href: "https://www.arabworldbooks.com/en/authors/moussa-naguib",
  },
  {
    slug: "neelwafurat-author",
    year: 2016,
    kind: "venue",
    title: b("كتب موسى نجيب موسى على نيل وفرات", "Books on Neel wa Furat"),
    outlet: b("نيل وفرات", "Neel wa Furat"),
    excerpt: b(
      "قائمة كتب متاحة للطلب عبر نيل وفرات: رعاية الموهوبين، العلاج في خدمة الفرد، وغيرها.",
      "A list of books available to order via Neel wa Furat: gifted-child care, casework therapy, and more.",
    ),
    body: [
      b(
        "رابط تجاري خارجي. الشراء يتم لدى الناشر أو المكتبة، لا عبر هذا الموقع.",
        "An external commercial link. Purchase is through the publisher or bookstore, not this site.",
      ),
    ],
    href: "https://www.neelwafurat.com/PopularBooks.aspx?q=author&id=egb146755&idautosub=5157298",
  },
  {
    slug: "goodreads-author",
    year: 2010,
    kind: "venue",
    title: b("موسى نجيب موسى على Goodreads", "Moussa Naguib Moussa on Goodreads"),
    outlet: b("Goodreads", "Goodreads"),
    excerpt: b(
      "قائمة مؤلفاته وتقييمات القراء، منها رواية «لحم البنات».",
      "His titles and reader ratings, including the novel Lahmat al-Banat.",
    ),
    body: [
      b(
        "منصة قراء عالمية. لا يعيد الأرشيف نشر النصوص.",
        "A global readers’ platform. The archive does not reprint the texts.",
      ),
    ],
    href: "https://www.goodreads.com/author/list/4364624._",
  }

];

export const seedGatherings: Gathering[] = [
  {
    slug: "thaqafa-1998",
    year: 1998,
    title: b("جائزة تشجيعية في التأليف المسرحي", "Encouragement prize in playwriting"),
    place: b("المجلس الأعلى للشباب والرياضة", "Supreme Council for Youth and Sports"),
    summary: b(
      "جائزة تشجيعية في المسابقة الإبداعية للقادة، بعد مركز ثانٍ في القصة القصيرة عام 1997.",
      "An encouragement prize in the leaders’ creative competition, after a second place in the short story in 1997.",
    ),
  },
  {
    slug: "naji-naaman",
    year: 2007,
    title: b("جائزة ناجي نعمان الأدبية", "Naji Naaman literary prize"),
    place: b("دار ناجي نعمان، لبنان", "Naji Naaman House, Lebanon"),
    summary: b(
      "جائزة الإبداع في مسابقة ناجي نعمان العالمية، وعضوية فخرية مدى الحياة في الدار. صدر له نص ضمن جوائز الدار مع ترجمة إنجليزية.",
      "The creativity prize of the Naji Naaman world competition, and a lifetime honorary membership. A text of his appeared in the house’s prize volume with an English translation.",
    ),
  },
  {
    slug: "qalam-hurr",
    year: 2011,
    title: b("مهرجان القلم الحر", "Free Pen festival"),
    place: b("مصر", "Egypt"),
    summary: b(
      "المركز الأول في مهرجان القلم الحر، في عام حصوله على الدكتوراه.",
      "First place at the Free Pen festival, the year he received his doctorate.",
    ),
  },
  {
    slug: "nadi-al-qissa",
    year: 2012,
    title: b("نادي القصة بأسيوط", "Assiut Story Club"),
    place: b("دورة المبدع نعيم الأسيوطي", "Naim al-Assiuti cycle"),
    summary: b(
      "المركز الثالث والدرع البرونزي في مسابقة القصة القصيرة جداً.",
      "Third place and the bronze shield in the very-short-story competition.",
    ),
  },
  {
    slug: "tarbia-2019",
    year: 2019,
    title: b("المؤتمر العلمي الدولي الأول في التربية الخاصة", "First international conference on special education"),
    place: b("مارس 2019", "March 2019"),
    summary: b(
      "شارك في تنظيمه وإدارته ضمن نشاطه العلمي في التربية الخاصة.",
      "He took part in organizing and running it, within his scholarly work on special education.",
    ),
  },
  {
    slug: "technology-2020",
    year: 2020,
    title: b("ذوو الاحتياجات الخاصة وثورة التكنولوجيا", "Special needs and the technology revolution"),
    place: b("نوفمبر 2020", "November 2020"),
    summary: b(
      "مؤتمر علمي شارَك في تنظيمه، في السنة التي أصدر فيها كتباً عن الموهبة والزواج المبكر وأدب الطفل.",
      "A scholarly meeting he helped organize, the year he published on giftedness, early marriage, and children’s literature.",
    ),
  },
];

export const seedServices: Service[] = [
  {
    slug: "family",
    title: b("استشارات أسرية", "Family consultation"),
    summary: b(
      "قراءة العلاقات داخل البيت: المعاملة الوالدية، والقرارات المبكرة، وما يضغط على الأسرة قبل أن يصير أزمة معلنة.",
      "Reading relationships at home: parenting, early decisions, and pressure on a family before it becomes a declared crisis.",
    ),
    firstConsultationFee: 300,
    currency: "EGP",
  },
  {
    slug: "behavior",
    title: b("المشكلات السلوكية للطفل", "Children’s behavior"),
    summary: b(
      "متابعة تسترشد بأدلته للآباء والمعلمين، من الفهم إلى محاولات الرعاية، بلا وعود علاجية مبالغ فيها.",
      "Follow-up guided by his books for parents and teachers — from understanding toward care, without inflated clinical promises.",
    ),
    firstConsultationFee: 350,
    currency: "EGP",
  },
  {
    slug: "gifted",
    title: b("الموهبة والاحتياجات الخاصة", "Giftedness and special needs"),
    summary: b(
      "خبرة ممتدة من رسالة الماجستير إلى كتب التوحد والإبداع عند ذوي الاحتياجات الخاصة.",
      "Experience running from the master’s thesis to his books on autism and creativity among people with special needs.",
    ),
    firstConsultationFee: 350,
    currency: "EGP",
  },
  {
    slug: "rehab",
    title: b("تأهيل أسر مرت بتجربة الحبس", "Families after imprisonment"),
    summary: b(
      "امتداد مباشر لبحث الدكتوراه: التأهيل الاجتماعي للأسرة بعد الإفراج، لا للفرد وحده.",
      "A direct extension of the doctorate: social rehabilitation of the family after release, not of the individual alone.",
    ),
    firstConsultationFee: 300,
    currency: "EGP",
  },
];

export const seedHeroOverlay: HeroOverlay = {
  visible: true,
  opacity: 60,
  badge: b("قاص وروائي", "Storyteller"),
  title: b("د. موسى نجيب موسى", "Dr. Moussa Naguib Moussa"),
  subtitle: b("دكتوراه بامتياز مع مرتبة الشرف الأولى، ٢٠١١", "Ph.D. with highest honors, 2011"),
};

export const seedHomeStats: HomeStat[] = [
  { n: b("١٩٩٤", "1994"), l: b("أول مجموعة قصصية", "First story collection") },
  { n: b("+٣٠", "30+"), l: b("كتاباً ودراسة في الأرشيف", "Books and studies in the archive") },
  { n: b("مطاي", "Matay"), l: b("الأدب والنادي والمدرسة", "Literature, club, and school") },
];

export const seedOfficeSection: HomeSectionCopy = {
  eyebrow: b("في المكتب", "In the study"),
  title: b("بين التمثال والورق", "Between the bust and the page"),
  body: b(
    "الصورة من مكتبه: كتب مكدسة، وتمثال نصفي، وكرسي عمل. السيرة المكتوبة تضعه أخصائياً اجتماعياً خبيراً في مدرسة مطاي، وكاتباً لناديها الأدبي.",
    "A photograph from his office: stacked books, a bust, a working chair. Published biographies place him as an expert social worker at Matay’s school, and a writer of its literary club.",
  ),
  image: "/portraits/office.jpg",
  imageFrame: { x: 50, y: 20, scale: 1, fit: "cover" },
};

export const seedCenterSection: HomeSectionCopy = {
  eyebrow: b("المركز", "The center"),
  title: b("احجز استشارة متخصصة مع دكتور موسى", "Book a specialized consultation with Dr. Moussa"),
  body: b(
    "مركز الدكتور موسى نجيب موسى للاستشارات الأسرية والخدمات التأهيلية: أسرة، سلوك طفل، موهبة، وأسر مرت بتجربة الحبس.",
    "The Dr. Moussa Naguib Moussa Center for family consultation and rehabilitation: family, child behavior, giftedness, and families after imprisonment.",
  ),
};

export const seedAboutTitle: Bi = b("موسى نجيب موسى معوض", "Moussa Naguib Moussa Moawad");
export const seedAboutBio: Bi = b(
  "وُلد في 17 يوليو 1971. كاتب قصة ورواية، وباحث جعل الخدمة الاجتماعية رفّاً مجاوراً للأدب: طفولة، أسرة، موهبة، وتأهيل بعد الحبس.",
  "Born on 17 July 1971. A writer of stories and novels, and a scholar who set social work beside literature: childhood, family, giftedness, and rehabilitation after imprisonment.",
);

export const seedGatheringsSideImage = "/portraits/conference.jpg";
export const seedConsultationEmail = "";

export const awards: Award[] = [
  { year: 1993, title: b("المركز الأول، قصة قصيرة، معسكر شباب أبي قير", "First prize, short story, Abu Qir youth camp") },
  { year: 1994, title: b("المركز الأول، الجمعية المصرية لرعاية المواهب", "First prize, Egyptian Association for the Care of Talents") },
  { year: 1997, title: b("المركز الثاني، المسابقة الإبداعية للقادة", "Second prize, leaders’ creative competition") },
  { year: 1998, title: b("جائزة تشجيعية في التأليف المسرحي", "Encouragement prize in playwriting") },
  { year: 2003, title: b("المركز الأول، متحف طه حسين، ومركز أول في مسابقة صالح هلال حنفي", "First prize, Taha Hussein Museum, and first prize in the Saleh Hilal Hanafi competition") },
  { year: 2004, title: b("المركز الأول، منتدى سنابس الإلكتروني", "First prize, Sanabis online forum") },
  { year: 2006, title: b("جائزة تشجيعية، مسابقة أخبار اليوم", "Encouragement prize, Akhbar al-Youm competition") },
  { year: 2007, title: b("جائزة ناجي نعمان العالمية، ومركز أول في ستوديو أكتور", "Naji Naaman world prize, and first prize at Studio Actor") },
  { year: 2011, title: b("المركز الأول، مهرجان القلم الحر", "First prize, Free Pen festival") },
  { year: 2012, title: b("المركز الثالث والدرع البرونزي، نادي القصة بأسيوط", "Third prize and bronze shield, Assiut Story Club") },
];

export const education: EducationItem[] = [
  {
    year: "1993",
    title: b("بكالوريوس الخدمة الاجتماعية", "B.A. in Social Work"),
    detail: b("كلية الخدمة الاجتماعية، جامعة القاهرة، فرع الفيوم. تقدير جيد.", "Faculty of Social Work, Cairo University, Fayoum branch. Grade: Good."),
  },
  {
    year: "1994",
    title: b("دبلوم سياسات وعلوم السكان", "Diploma in Population Policy"),
    detail: b("قسم الاجتماع، كلية الآداب، جامعة المنيا.", "Sociology, Faculty of Arts, Minya University."),
  },
  {
    year: "1997",
    title: b("دبلوم رعاية الشباب", "Diploma in Youth Care"),
    detail: b("كلية الخدمة الاجتماعية، جامعة حلوان. تقدير جيد جداً.", "Faculty of Social Work, Helwan University. Grade: Very Good."),
  },
  {
    year: "2003",
    title: b("ماجستير خدمة الفرد", "M.A. in Casework"),
    detail: b("جامعة حلوان. «أساليب المعاملة الوالدية للأطفال الموهوبين»، مع التوصية بالتداول.", "Helwan University. Parenting styles with gifted children, recommended for circulation."),
  },
  {
    year: "2011",
    title: b("دكتوراه طرق الخدمة الاجتماعية", "Ph.D. in Social Work Methods"),
    detail: b("جامعة الفيوم. امتياز مع مرتبة الشرف الأولى. تأهيل أسرة سجين الثأر بعد الإفراج.", "Fayoum University. Highest honors. Rehabilitation of a revenge-prisoner’s family after release."),
  },
];

export const roles: Bi[] = [
  b("مدير مركز الدكتور موسى نجيب موسى للاستشارات الأسرية والخدمات التأهيلية.", "Director of the Dr. Moussa Naguib Moussa Center for family consultation and rehabilitation."),
  b("أخصائي اجتماعي خبير بمدرسة مطاي الثانوية الصناعية بنين.", "Expert social worker at Matay Industrial Secondary School for boys."),
  b("رئيس جماعة المشربية الأدبية بمطاي، ورئيس تحرير مجلة النادي الصادرة عن النادي الرياضي.", "Chair of the Mashrabiyya literary group in Matay, and editor of the club magazine."),
  b("رئيس مجلس الإدارة ورئيس تحرير مجلة العلم الأدب الإلكترونية.", "Chair and editor-in-chief of the electronic magazine Al-Ilm al-Adab."),
  b("محاضر مركزي معتمد بوزارة الثقافة، ومسؤول النشاط الثقافي بنادي مطاي.", "An accredited central lecturer for the Ministry of Culture, and cultural officer at the Matay club."),
  b("عضو اتحاد الكتاب العرب ورابطة الأدباء العرب، وعضو فخري مدى الحياة في دار ناجي نعمان بلبنان.", "Member of the Arab Writers Union and the Arab Writers’ League, and a lifetime honorary member of Naji Naaman House in Lebanon."),
  b("محرر مساعد في مجلة البحوث والدراسات بجامعة يحيى فارس في المدية، الجزائر، وعضو هيئة مستشارين لمجلة الجنان.", "Assistant editor of a research journal at Yahya Fares University in Médéa, Algeria, and a scientific advisor to Al-Jinan journal."),
];

export const portraits: HeroSlide[] = [
  {
    src: "/portraits/portrait.jpg",
    alt: b("صورة قريبة للدكتور موسى نجيب موسى", "Close portrait of Dr. Moussa Naguib Moussa"),
    frame: { x: 50, y: 15, scale: 1, fit: "cover" },
    badge: b("قاص وروائي", "Storyteller"),
    title: b("د. موسى نجيب موسى", "Dr. Moussa Naguib Moussa"),
    subtitle: b("دكتوراه بامتياز مع مرتبة الشرف الأولى، ٢٠١١", "Ph.D. with highest honors, 2011"),
  },
  {
    src: "/portraits/evening.jpg",
    alt: b("الدكتور موسى في مناسبة مسائية", "Dr. Moussa at an evening gathering"),
    frame: { x: 50, y: 15, scale: 1, fit: "cover" },
    badge: b("عضوية أدبية", "Literary Circles"),
    title: b("اتحاد الكتاب العرب", "Arab Writers Union"),
    subtitle: b("رئيس جماعة المشربية الأدبية ومجلة العلم الأدب", "Chair of Mashrabiyya Literary Group & Al-Ilm al-Adab"),
  },
  {
    src: "/portraits/laugh.jpg",
    alt: b("صورة من 11 أكتوبر 2024", "A photograph dated 11 October 2024"),
    frame: { x: 50, y: 15, scale: 1, fit: "cover" },
    badge: b("مسيرة ممتدة", "Ongoing Legacy"),
    title: b("من القصة إلى التأهيل", "From Fiction to Rehabilitation"),
    subtitle: b("أكثر من ثلاثين مؤلفاً بين الأدب والخدمة الاجتماعية", "Over thirty titles across literature and social work"),
  },
  {
    src: "/portraits/office.jpg",
    alt: b("في مكتبه إلى جوار تمثال نصفي", "In his office beside a bust"),
    frame: { x: 50, y: 20, scale: 1, fit: "cover" },
    badge: b("في المكتب", "In the Study"),
    title: b("بين التمثال والورق", "Between the Bust and the Page"),
    subtitle: b("أخصائي اجتماعي خبير وكاتب بنادي أدب مطاي", "Expert social worker and Matay Literary Club writer"),
  },
  {
    src: "/portraits/conference.jpg",
    alt: b("في لقاء عام", "At a public meeting"),
    frame: { x: 50, y: 20, scale: 1, fit: "cover" },
    badge: b("محافل وجوائز", "Conferences & Prizes"),
    title: b("مؤتمرات التربية الخاصة", "Special Education Conferences"),
    subtitle: b("جائزة ناجي نعمان العالمية وعضوية فخرية مدى الحياة", "Naji Naaman International Prize & Lifetime Honorary Member"),
  },
];

export const seedAskSection: AskSectionConfig = {
  badge: b("مساعد الأرشيف", "Archive assistant"),
  title: b("اسأل الأرشيف", "Ask the archive"),
  subtitle: b(
    "يجيب من السيرة والمؤلفات الموثقة في هذا الموقع فقط. لا يتقمص صوت الكاتب، ولا يخترع اقتباسات.",
    "It answers only from the life and titles documented on this site. It does not impersonate the writer or invent quotations.",
  ),
  prompts: {
    ar: [
      "ما مجالات كتابة الدكتور موسى نجيب موسى؟",
      "ما رسالة الدكتوراه؟",
      "اذكر كتباً للأطفال وردت في الأرشيف.",
      "ما صلة مطاي بسيرته؟",
    ],
    en: [
      "What does Dr. Moussa Naguib Moussa write about?",
      "What was the doctoral thesis?",
      "Name children’s books listed in the archive.",
      "How does Matay figure in his life?",
    ],
  },
};

export function categoryTitle(id: WorkCategory, lang: Lang) {
  const row = categories.find((c) => c.id === id);
  return row ? row.title[lang] : id;
}

export const seedSeo: SeoConfig = {
  metaTitle: b(
    "الدكتور موسى نجيب موسى | قاص وروائي وباحث في الخدمة الاجتماعية",
    "Dr. Moussa Naguib Moussa | Novelist, Storyteller & Social Work Scholar",
  ),
  titleTemplate: b("{page} — {site}", "{page} — {site}"),
  metaDescription: b(
    "الموقع والأرشيف الرسمي للدكتور موسى نجيب موسى: السيرة الذاتية، المؤلفات والكتب، المقالات، المؤتمرات، وحجز الاستشارات الأسرية والتأهيلية.",
    "Official archive of Dr. Moussa Naguib Moussa: biography, books and literary works, essays, conferences, and family & rehabilitation consultations.",
  ),
  keywords: {
    ar: [
      "موسى نجيب موسى",
      "الدكتور موسى نجيب موسى",
      "موسى نجيب موسى معوض",
      "قاص وروائي مصري",
      "مؤلفات دكتور موسى نجيب",
      "استشارات أسرية وتأهيلية",
      "أدب الطفل العربي",
      "تأهيل أسر السجناء",
      "نادي أدب مطاي",
      "اتحاد الكتاب العرب",
    ],
    en: [
      "Moussa Naguib Moussa",
      "Dr. Moussa Naguib Moussa",
      "Egyptian novelist",
      "Arabic short stories",
      "family consultation",
      "social work rehabilitation",
      "children literature",
      "Arab Writers Union",
    ],
  },
  robots: "index, follow",
  canonicalUrl: "",
  googleSiteVerification: "",
  schema: {
    enabled: true,
    personName: b("الدكتور موسى نجيب موسى", "Dr. Moussa Naguib Moussa"),
    jobTitle: b(
      "قاص وروائي وباحث في الخدمة الاجتماعية ومستشار أسري وتأهيلي",
      "Storyteller, Novelist, Social Work Researcher & Family Consultant",
    ),
    locality: b("مطاي، المنيا", "Matay, Minya"),
    country: b("مصر", "Egypt"),
    knowsAbout: {
      ar: [
        "القصة القصيرة",
        "الرواية العربية",
        "أدب الطفل",
        "المسرح",
        "الخدمة الاجتماعية",
        "الاستشارات الأسرية",
        "رعاية الموهوبين",
        "التأهيل الاجتماعي",
      ],
      en: [
        "Short Fiction",
        "Arabic Novel",
        "Children's Literature",
        "Theatre",
        "Social Work",
        "Family Counseling",
        "Gifted Children",
        "Social Rehabilitation",
      ],
    },
  },
};

export const DEFAULT_THEME_COLORS: ThemeColors = {
  primary: "#6e3b2e",
  secondary: "#3f6a60",
  canvas: "#f3eee6",
  paper: "#faf6f0",
  ink: "#2c2824",
  muted: "#6f675e",
  line: "#e3d9cc",
};

export const THEME_PRESETS: { id: string; title: Bi; colors: ThemeColors }[] = [
  {
    id: "umber-paper",
    title: b("ورق دافئ وعنبر (الافتراضي)", "Warm Paper & Umber (Default)"),
    colors: DEFAULT_THEME_COLORS,
  },
  {
    id: "atlantic-ink",
    title: b("كحلي أطلسي ونحاسي", "Atlantic Navy & Copper"),
    colors: {
      primary: "#1e3a5f",
      secondary: "#9a5b25",
      canvas: "#f2f4f7",
      paper: "#ffffff",
      ink: "#1a222d",
      muted: "#5b6574",
      line: "#dce2ea",
    },
  },
  {
    id: "emerald-archive",
    title: b("زمردي تراثي وخشب الجوز", "Heritage Emerald & Walnut"),
    colors: {
      primary: "#1b4d3e",
      secondary: "#7a442e",
      canvas: "#f1f4f0",
      paper: "#fbfcfa",
      ink: "#1f2924",
      muted: "#5f6c64",
      line: "#d7e0d8",
    },
  },
  {
    id: "burgundy-ivory",
    title: b("عنابي ملكي وعاجي", "Royal Burgundy & Ivory"),
    colors: {
      primary: "#6b1d2f",
      secondary: "#2b5b6c",
      canvas: "#f7f1ee",
      paper: "#fffdfb",
      ink: "#291e21",
      muted: "#705f64",
      line: "#e7d8d3",
    },
  },
  {
    id: "nocturne-gold",
    title: b("داكن ليلي وذهبي عتيق", "Nocturne & Antique Gold"),
    colors: {
      primary: "#c2845b",
      secondary: "#5da392",
      canvas: "#161412",
      paper: "#211d1a",
      ink: "#f3ece2",
      muted: "#b0a496",
      line: "#38312b",
    },
  },
];

export const DEFAULT_SHARE_IMAGE = "/dr-mousa-share-card.jpg";

export function normalizeShareImagePath(value?: string): string {
  const trimmed = String(value ?? "").trim();
  if (!trimmed || trimmed === "/og.jpg" || trimmed === "/og.png" || trimmed === "og.jpg" || trimmed === "og.png") {
    return DEFAULT_SHARE_IMAGE;
  }
  return trimmed;
}

export const seedBrand: BrandIdentity = {
  siteName: b("موسى نجيب موسى", "Moussa Naguib Moussa"),
  siteBadge: b("أرشيف أدبي", "A literary archive"),
  siteTagline: b("قاص · روائي · خدمة اجتماعية", "Fiction · social work"),
  headerLabel: b("موقع الدكتور موسى نجيب موسى", "Dr. Moussa Naguib Moussa"),
  footerNote: b(
    "أرشيف تعريفي مبني على السير المنشورة. ليس ناطقاً رسمياً إلا حين ينشر المشرف من الاستوديو.",
    "An introductory archive drawn from published biographies. It speaks for the studio only after a supervisor publishes.",
  ),
  ogImage: DEFAULT_SHARE_IMAGE,
  ogImageAlt: b("الموقع الرسمي للدكتور موسى نجيب موسى", "Official Website of Dr. Moussa Naguib Moussa"),
  ogTitle: b(
    "موسى نجيب موسى — قاص وروائي وباحث في الخدمة الاجتماعية",
    "Moussa Naguib Moussa — Writer & Social Work Scholar",
  ),
  ogDescription: b(
    "الأرشيف الرسمي للمؤلفات والروايات والمقالات والمؤتمرات وحجز الاستشارات الأسرية والتأهيلية.",
    "Official archive of works, essays, conferences, and family rehabilitation consultations.",
  ),
  twitterCard: "summary_large_image",
  fbAppId: "",
  favicon: "/assets/aistudio/icon_76793ea4.jpg",
  appleTouchIcon: "/assets/aistudio/icon_76793ea4.jpg",
  logoUrl: "",
  showLogoInHeader: false,
  colors: DEFAULT_THEME_COLORS,
  themeColor: "#6e3b2e",
  cardRadius: "rounded",
};

export const GOOGLE_KEYWORD_SUGGESTIONS: { ar: string[]; en: string[] } = {
  ar: [
    "الدكتور موسى نجيب موسى",
    "مؤلفات دكتور موسى نجيب",
    "مركز الاستشارات الأسرية والتأهيلية",
    "علاج اضطرابات الأطفال السلوكية",
    "توجيه الأسر ورعاية الموهوبين",
    "أدب مصري معاصر",
    "قصص أطفال هادفة",
    "دراسات الخدمة الاجتماعية",
    "حجز استشارة أسرية أونلاين",
    "تأهيل أسر المفرج عنهم",
  ],
  en: [
    "Dr. Moussa Naguib Moussa",
    "Arabic literary archive",
    "Egyptian short story writer",
    "Family counseling Egypt",
    "Child behavioral guidance",
    "Gifted children parenting",
    "Social rehabilitation research",
    "Arabic children books",
  ],
};

export type ArchiveBase = {
  intro: Bi;
  portrait: string;
  portraitFrame?: ImageFrame;
  heroSlides: HeroSlide[];
  heroOverlay: HeroOverlay;
  homeStats: HomeStat[];
  officeSection: HomeSectionCopy;
  centerSection: HomeSectionCopy;
  aboutTitle: Bi;
  aboutBio: Bi;
  aboutPhotos: HeroSlide[];
  education: EducationItem[];
  roles: Bi[];
  awards: Award[];
  gatheringsSideImage: string;
  gatheringsSideImageFrame?: ImageFrame;
  showGatheringsSideImage: boolean;
  consultationEmail: string;
  socials: SocialLink[];
  works: Work[];
  articles: Article[];
  gatherings: Gathering[];
  services: Service[];
  askSection: AskSectionConfig;
  archiveFacts: string;
  seo: SeoConfig;
  brand: BrandIdentity;
};

export function applyOverride(base: ArchiveBase, override: SiteOverride | null): ArchiveBase {
  if (!override) return base;
  return {
    intro: override.intro ?? base.intro,
    portrait: override.portrait || base.portrait,
    portraitFrame: override.portraitFrame ?? base.portraitFrame,
    heroSlides: override.heroSlides?.length ? override.heroSlides : base.heroSlides,
    heroOverlay: override.heroOverlay
      ? { ...base.heroOverlay, ...override.heroOverlay }
      : base.heroOverlay,
    homeStats: override.homeStats?.length ? override.homeStats : base.homeStats,
    officeSection: override.officeSection ?? base.officeSection,
    centerSection: override.centerSection ?? base.centerSection,
    aboutTitle: override.aboutTitle ?? base.aboutTitle,
    aboutBio: override.aboutBio ?? base.aboutBio,
    aboutPhotos: override.aboutPhotos?.length ? override.aboutPhotos : base.aboutPhotos,
    education: override.education?.length ? override.education : base.education,
    roles: override.roles?.length ? override.roles : base.roles,
    awards: override.awards?.length ? override.awards : base.awards,
    gatheringsSideImage: override.gatheringsSideImage ?? base.gatheringsSideImage,
    gatheringsSideImageFrame: override.gatheringsSideImageFrame ?? base.gatheringsSideImageFrame,
    showGatheringsSideImage:
      override.showGatheringsSideImage !== undefined
        ? override.showGatheringsSideImage
        : base.showGatheringsSideImage,
    consultationEmail: override.consultationEmail ?? base.consultationEmail,
    socials: override.socials?.length ? override.socials : base.socials,
    works: override.works ?? base.works,
    articles: override.articles ?? base.articles,
    gatherings: override.gatherings ?? base.gatherings,
    services: override.services ?? base.services,
    askSection: override.askSection
      ? {
          ...base.askSection,
          ...override.askSection,
          prompts: override.askSection.prompts ?? base.askSection.prompts,
        }
      : base.askSection,
    archiveFacts: override.archiveFacts ?? base.archiveFacts,
    seo: override.seo
      ? {
          ...base.seo,
          ...override.seo,
          keywords: override.seo.keywords
            ? {
                ar: override.seo.keywords.ar ?? base.seo.keywords.ar,
                en: override.seo.keywords.en ?? base.seo.keywords.en,
              }
            : base.seo.keywords,
          schema: override.seo.schema
            ? {
                ...base.seo.schema,
                ...override.seo.schema,
                knowsAbout: override.seo.schema.knowsAbout
                  ? {
                      ar: override.seo.schema.knowsAbout.ar ?? base.seo.schema.knowsAbout.ar,
                      en: override.seo.schema.knowsAbout.en ?? base.seo.schema.knowsAbout.en,
                    }
                  : base.seo.schema.knowsAbout,
              }
            : base.seo.schema,
        }
      : base.seo,
    brand: override.brand
      ? {
          ...base.brand,
          ...override.brand,
          ogImage: normalizeShareImagePath(override.brand.ogImage ?? base.brand.ogImage),
          colors: override.brand.colors
            ? { ...base.brand.colors, ...override.brand.colors }
            : base.brand.colors,
        }
      : base.brand,
  };
}

export function factSheet(customWorks: Work[] = seedWorks): string {
  const titles = customWorks.map((w) => `${w.title.ar} (${w.year})`).join("؛ ");
  return [
    "موسى نجيب موسى معوض، مواليد 17 يوليو 1971، قاص وروائي مصري وباحث في الخدمة الاجتماعية، مرتبط بمطاي في المنيا.",
    "المؤهلات: بكالوريوس خدمة اجتماعية جامعة القاهرة فرع الفيوم 1993؛ دبلوم سكان المنيا 1994؛ دبلوم رعاية الشباب حلوان 1997؛ ماجستير حلوان 2003 عن أساليب المعاملة الوالدية للأطفال الموهوبين؛ دكتوراه الفيوم 2011 بامتياز مع مرتبة الشرف الأولى عن التأهيل الاجتماعي لأسرة سجين الأخذ بالثأر.",
    "يدير مركز الدكتور موسى نجيب موسى للاستشارات الأسرية والخدمات التأهيلية. عضو اتحاد الكتاب العرب، وعضو فخري مدى الحياة في دار ناجي نعمان.",
    `مؤلفات موثقة في هذا الأرشيف: ${titles}.`,
    "لا تخترع اقتباسات من كتبه، ولا تنسب إليه كلاماً غير وارد هنا. إن لم تعرف، قل إن المعلومة غير موجودة في الأرشيف.",
  ].join("\n");
}
