import type { TrafficApi } from "../chat-traffic-types";
import type { ServerBandwidth } from "../pages/server-bandwidth";
import { useAdminResource } from "./useAdminResource";

const watch = { topic: "admin-bandwidth" } as const;

export function useServerBandwidth(api: TrafficApi) {
  return useAdminResource<ServerBandwidth>(api, "/admin/api/dashboard/bandwidth", watch);
}
