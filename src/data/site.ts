// 內容資料：實際內容存在 src/data/content/*.json，由後台（admin/）編輯並 commit 回 repo。
// 這裡負責驗證格式並整理成元件要用的形狀；格式錯誤時 build 直接失敗，舊版網站會繼續上線，不會發布壞掉的頁面。
import { z } from 'astro/zod';
import contactJson from './content/contact.json';
import worksJson from './content/works.json';
import coursesJson from './content/courses.json';
import bookingJson from './content/booking.json';
import productsJson from './content/products.json';
import studioJson from './content/studio.json';

const utm = 'utm_source=atticart_site&utm_medium=referral&utm_campaign=moon_shop';
/** Pinkoi 連結自動補上來源追蹤參數（後台只要貼乾淨的網址） */
const withUtm = (url: string) =>
  /pinkoi\.com/.test(url) && !/[?&]utm_source=/.test(url) ? `${url}${url.includes('?') ? '&' : '?'}${utm}` : url;

const text = z.string().trim().min(1);
const opt = z.string().trim().optional().transform((v) => v || undefined);
const url = z.string().trim().url();
const imageName = z.string().regex(/^[a-z0-9][a-z0-9-]*\.(jpe?g|png|webp)$/i, '圖片檔名只能用英數與 -');

const parse = <T extends z.ZodTypeAny>(name: string, schema: T, data: unknown): z.infer<T> => {
  const r = schema.safeParse(data);
  if (!r.success) {
    const issues = r.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`src/data/content/${name} 格式錯誤：\n${issues}`);
  }
  return r.data;
};

const rawContact = parse(
  'contact.json',
  z.object({
    company: text,
    address: text,
    mapUrl: url,
    phone: z.string().trim().regex(/^0\d[\d-]{6,12}$/, '電話格式例：0973-277-157'),
    email: z.string().trim().email(),
    facebook: url,
    instagram: url,
    pinkoi: url,
    messenger: url,
    igDirect: url,
  }),
  contactJson,
);

export const contact = {
  ...rawContact,
  // 0973-277-157 → tel:+886973277157
  phoneHref: `tel:+886${rawContact.phone.replace(/\D/g, '').replace(/^0/, '')}`,
  pinkoi: withUtm(rawContact.pinkoi),
};

const studio = parse(
  'studio.json',
  z.object({
    philosophy: z.array(text).min(1),
    clients: z.array(text),
    spaceUses: z.array(text),
    spaceCapacityNote: text,
  }),
  studioJson,
);
export const { philosophy, clients, spaceUses, spaceCapacityNote } = studio;

// 作品：照片在 src/assets/works/，image 為檔名
const workSchema = z.object({ title: text, medium: text, image: imageName, alt: text });
export type Work = z.infer<typeof workSchema>;
export const works: Work[] = parse('works.json', z.array(workSchema).min(1), worksJson);

// 課程：缺的資訊（價格、年齡、人數、時段…）列在 docs/owner-todo.md，拿到再補欄位
const courseSchema = z.object({
  /** 錨點：菜單上每堂課是 #course-<id>（小舖的課程連結指向 #course-rhone） */
  id: z.string().regex(/^[a-z0-9-]+$/, 'id 只能用小寫英數與 -'),
  name: text,
  note: text,
  duration: opt,
  /** 沒填 = 價格請洽；由組標題下方的 groupNote 統一說明，不逐列重複 */
  price: opt,
  /** 計價單位，例如「/ 人」 */
  unit: opt,
  tag: opt,
  /** 適合對象標籤 */
  audience: z.array(text).optional().transform((v) => (v?.length ? v : undefined)),
  /** 可預約時段 */
  slots: opt,
  /** 成品照：works 裡的檔名，菜單顯示縮圖 */
  work: opt,
  /** 縮圖裁切焦點（CSS object-position），預設置中 */
  workFocus: opt,
});
export type Course = z.infer<typeof courseSchema>;

const groupSchema = z.object({ title: text, en: text, groupNote: opt, items: z.array(courseSchema) });
export type CourseGroup = z.infer<typeof groupSchema>;
export const courseGroups: CourseGroup[] = parse('courses.json', z.array(groupSchema).min(1), coursesJson);

{
  const ids = courseGroups.flatMap((g) => g.items.map((c) => c.id));
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) throw new Error(`src/data/content/courses.json 格式錯誤：課程 id「${dup}」重複`);
  for (const c of courseGroups.flatMap((g) => g.items)) {
    if (c.work && !works.some((w) => w.image === c.work)) {
      throw new Error(`src/data/content/courses.json 格式錯誤：課程「${c.name}」的成品照 ${c.work} 不在作品列表裡`);
    }
  }
}

export const bookingNotes = parse(
  'booking.json',
  z.object({ steps: z.array(text).min(1), slotsNote: opt }),
  bookingJson,
);

// 主打商品：照片在 src/assets/products/
const productSchema = z.object({ name: text, desc: text, price: text, href: url, image: imageName, alt: text });
export type Product = z.infer<typeof productSchema>;
export const products: Product[] = parse('products.json', z.array(productSchema).min(1), productsJson).map((p) => ({
  ...p,
  href: withUtm(p.href),
}));
