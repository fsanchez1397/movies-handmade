import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("api/trailer/:id", "routes/api.trailer.ts"),
] satisfies RouteConfig;
