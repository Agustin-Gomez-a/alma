import { randomUUID } from "node:crypto";
import { cleanText, slugify } from "@/lib/format";
import type { ProductInput } from "@/lib/types";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export type ParsedProduct = { id: string; slug: string; input: ProductInput };

export async function parseProductForm(
  form: FormData,
  previousImage = "",
  existingSlug = "",
): Promise<ParsedProduct> {
  const title = cleanText(form.get("title"), 120);
  const subtitle = cleanText(form.get("subtitle"), 180);
  const description = cleanText(form.get("description"), 3000);
  const category = cleanText(form.get("category"), 80) || "Piezas";
  const price = Number(cleanText(form.get("price_ars"), 20));
  const stock = Number(cleanText(form.get("stock"), 20));
  const imageUrl = cleanText(form.get("image_url"), 4_500_000);
  const removeImage = cleanText(form.get("remove_image"), 5) === "true";
  const featured = cleanText(form.get("featured"), 5) === "true";
  const active = cleanText(form.get("active"), 5) === "true";

  if (!title) throw new Error("Escribí el título de la pieza.");
  if (!Number.isSafeInteger(price) || price < 0) throw new Error("El precio debe ser un número entero en pesos.");
  if (!Number.isSafeInteger(stock) || stock < 0 || stock > 1_000_000) {
    throw new Error("El stock debe ser un entero entre 0 y 1.000.000.");
  }

  let image = removeImage ? "" : imageUrl || previousImage;
  const uploaded = form.get("image_file");
  if (uploaded instanceof File && uploaded.size > 0) {
    if (!ALLOWED_IMAGE_TYPES.has(uploaded.type)) throw new Error("Usá una imagen JPG, PNG, WebP o AVIF.");
    if (uploaded.size > MAX_IMAGE_BYTES) throw new Error("La imagen debe pesar hasta 3 MB.");
    const data = Buffer.from(await uploaded.arrayBuffer()).toString("base64");
    image = `data:${uploaded.type};base64,${data}`;
  }

  if (image && !image.startsWith("/") && !image.startsWith("data:image/") && !/^https?:\/\//i.test(image)) {
    throw new Error("La imagen debe ser una URL http/https o un archivo cargado.");
  }
  if (image.startsWith("data:image/") && image.length > 4_300_000) {
    throw new Error("La imagen optimizada supera el límite permitido.");
  }

  const id = randomUUID();
  const baseSlug = slugify(title) || "pieza";

  return {
    id,
    slug: existingSlug || `${baseSlug}-${id.slice(0, 6)}`,
    input: { title, subtitle, description, category, price_ars: price, stock, image_url: image, featured, active },
  };
}
