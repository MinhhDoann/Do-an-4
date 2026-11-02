export type ShowType = "Acoustic" | "Live show" | "Đêm nhạc";
export type ShowFilter = "Tất cả" | ShowType;

export interface Show {
  id: number;
  name: string;
  note: string;
  type: ShowType;
  date: string;
  price: number;
  image: string;
  imageAlt: string;
  theme: "warm" | "rose" | "green" | "blue";
  label: string;
  place: string;
  text: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}
