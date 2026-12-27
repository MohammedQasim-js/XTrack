import {
  Ban,
  Bot,
  Cloud,
  Coffee,
  Dumbbell,
  File,
  FileText,
  Headphones,
  Image as ImageIcon,
  Keyboard,
  Lamp,
  Laptop,
  Music,
  Newspaper,
  PenTool,
  ReceiptText,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Watch,
  type LucideIcon,
} from "lucide-react";

import type {
  DemoAsset,
  DocumentType,
  ProductIconKey,
  SubscriptionIconKey,
} from "@/lib/demo/data";

export const productIcons: Record<ProductIconKey, LucideIcon> = {
  headphones: Headphones,
  coffee: Coffee,
  watch: Watch,
  robot: Bot,
  grinder: Settings2,
  stand: Laptop,
  lamp: Lamp,
  keyboard: Keyboard,
};

export const subscriptionIcons: Record<SubscriptionIconKey, LucideIcon> = {
  cloud: Cloud,
  music: Music,
  image: ImageIcon,
  dumbbell: Dumbbell,
  pen: PenTool,
  newspaper: Newspaper,
};

export const documentTypeIcons: Record<DocumentType, LucideIcon> = {
  receipt: ReceiptText,
  warranty: ShieldCheck,
  "renewal-notice": RefreshCw,
  invoice: FileText,
  "cancellation-notice": Ban,
  other: File,
};

export function getAssetIcon(asset: DemoAsset): LucideIcon {
  return asset.kind === "product"
    ? productIcons[asset.icon]
    : subscriptionIcons[asset.icon];
}
