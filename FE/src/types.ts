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

// GET /api/shows trả mỗi dòng là một suất diễn, không phải chương trình.
export interface ShowTimeResponse {
  id: string;
  showId: string;
  name: string;
  info: string | null;
  image: string | null;
  startAt: string;
  endAt: string;
  place: string;
  address: string;
  price: string | null;
}

export interface LiveShow extends Omit<Show, "id" | "price" | "type"> {
  id: string;
  showId: string;
  price: string | null;
  type: "Suất diễn";
  address: string;
}
