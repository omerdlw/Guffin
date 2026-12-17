import {
  createSearchBatchHandler,
  searchListHits,
  searchMovieHits,
  searchPersonHits,
  searchReviewHits,
  searchSeriesHits,
  searchUserHits,
} from "@/discover/search/queries";

export const GET = createSearchBatchHandler({
  lists: searchListHits,
  movies: searchMovieHits,
  people: searchPersonHits,
  reviews: searchReviewHits,
  series: searchSeriesHits,
  users: searchUserHits,
});
