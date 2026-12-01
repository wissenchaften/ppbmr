import type { ComponentType, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";

const mockSupabaseFrom = vi.fn();
let mockRouteParams: { id?: string; slug?: string } = {};

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => ({
    options: opts,
    ...opts,
    useParams: () => mockRouteParams,
    useNavigate: () => vi.fn(),
    useSearch: () => ({}),
  }),
  Link: ({ children, to }: { children: ReactNode; to?: string }) => (
    <a href={to ?? "/"}>{children}</a>
  ),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    session: null,
    loading: false,
    isAdmin: false,
    isMember: false,
  }),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (...args: unknown[]) => mockSupabaseFrom(...args),
  },
}));

import { Route as ArticleDetailRoute } from "@/routes/artikel.$id";
import { Route as WorkshopDetailRoute } from "@/routes/bengkel.$slug";
import { Route as AdminRoute } from "@/routes/admin";
import { Route as ArticlesIndexRoute } from "@/routes/artikel.index";
import { Route as AuthRoute } from "@/routes/auth";
import { Route as DashboardRoute } from "@/routes/dashboard";

describe("Dynamic route param validation & route search schemas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRouteParams = {};
  });

  it("rejects non-UUID article IDs before querying Supabase in loader and component", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const loader = ArticleDetailRoute.options.loader as (ctx: {
      context: { queryClient: QueryClient };
      params: { id: string };
    }) => Promise<{ article: unknown }>;

    const loaderRes = await loader({
      context: { queryClient },
      params: { id: "bukan-uuid" },
    });
    expect(loaderRes).toEqual({ article: null });
    expect(mockSupabaseFrom).not.toHaveBeenCalled();

    mockRouteParams = { id: "bukan-uuid" };
    const ArticlePage = ArticleDetailRoute.options.component as ComponentType;
    render(
      <QueryClientProvider client={queryClient}>
        <ArticlePage />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Artikel tidak tersedia/i)).toBeDefined();
    expect(mockSupabaseFrom).not.toHaveBeenCalled();
  });

  it("rejects invalid workshop slugs before querying Supabase in loader and component", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const loader = WorkshopDetailRoute.options.loader as (ctx: {
      context: { queryClient: QueryClient };
      params: { slug: string };
    }) => Promise<{ workshop: unknown }>;

    const loaderRes = await loader({
      context: { queryClient },
      params: { slug: "INVALID SLUG!" },
    });
    expect(loaderRes).toEqual({ workshop: null });
    expect(mockSupabaseFrom).not.toHaveBeenCalled();

    mockRouteParams = { slug: "INVALID SLUG!" };
    const WorkshopPage = WorkshopDetailRoute.options.component as ComponentType;
    render(
      <QueryClientProvider client={queryClient}>
        <WorkshopPage />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("heading", { name: "Bengkel Tidak Ditemukan" })).toBeDefined();
    expect(mockSupabaseFrom).not.toHaveBeenCalled();
  });

  it("wires Zod validateSearch schemas on admin, artikel, auth, and dashboard routes", () => {
    for (const routeObj of [AdminRoute, ArticlesIndexRoute, AuthRoute, DashboardRoute]) {
      const vs = (routeObj.options as { validateSearch?: { parse?: (v: unknown) => unknown } })
        .validateSearch;
      expect(vs).toBeDefined();
      expect(typeof vs?.parse).toBe("function");
    }

    const adminVs = AdminRoute.options.validateSearch as { parse: (v: unknown) => unknown };
    expect(adminVs.parse({ tab: "corrupted", sub: 123 })).toEqual({ tab: "overview" });

    const articlesVs = ArticlesIndexRoute.options.validateSearch as {
      parse: (v: unknown) => unknown;
    };
    expect(articlesVs.parse({ q: "  oli  ", category: "INVALID!" })).toEqual({
      q: "oli",
      category: undefined,
    });

    const authVs = AuthRoute.options.validateSearch as { parse: (v: unknown) => unknown };
    expect(authVs.parse({ mode: "bogus" })).toEqual({ mode: undefined });

    const dashVs = DashboardRoute.options.validateSearch as { parse: (v: unknown) => unknown };
    expect(dashVs.parse({ tab: "articles", sub: "list" })).toEqual({
      section: "articles",
      tab: "articles",
      sub: "list",
    });
  });
});
