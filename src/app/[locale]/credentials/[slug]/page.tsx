import {
  PortfolioDetail,
  portfolioDetailMetadata,
  type PortfolioDetailRoute,
} from "../../../../components/public/portfolio-detail";

export function generateMetadata(route: PortfolioDetailRoute) {
  return portfolioDetailMetadata(route, "credentials");
}

export default function Page(route: PortfolioDetailRoute) {
  return <PortfolioDetail {...route} group="credentials" />;
}
