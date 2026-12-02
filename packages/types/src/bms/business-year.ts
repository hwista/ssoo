export interface BmsBusinessYear {
  id: string;
  year: number;
  displayName: string;
  sortOrder: number;
  isActive: boolean;
}

export interface BmsBusinessYearCreateInput {
  year: number;
}

export interface BmsBusinessYearUpdateInput {
  isActive: boolean;
}
