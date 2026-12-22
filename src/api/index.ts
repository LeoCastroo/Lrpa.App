import { default as user } from "./user";
import { default as services } from "./services";
import { default as imports } from "./imports";
import { default as panel } from "./panel";
import { default as pendencies } from "./pendencies";
import { default as users } from "./users";
import { default as lake } from "./lake";
import { default as credentials } from "./credentials";
import { default as clients } from "./clients";
import { default as feedback } from "./feedback";
import { default as consolidation } from "./consolidation";
import { default as onDemand } from "./on-demand";

export interface Pagination {
  page: number;
  limit?: number;
  sortField?: string;
  sortOrder?: "asc" | "desc";
}

export default {
  user,
  services,
  imports,
  panel,
  pendencies,
  users,
  lake,
  credentials,
  clients,
  feedback,
  consolidation,
  onDemand,
};
