export interface DbFunctions {
  get_account_follow_counts: {
    args: { p_account_id: string | null };
    returns: { followers_count: number; following_count: number }[];
  };
  get_account_follow_target: {
    args: { p_user_id: string | null };
    returns: { id: string; is_private: boolean }[];
  };
  get_account_follows: {
    args: {
      p_account_id: string | null;
      p_direction: string | null;
      p_before?: string | null;
      p_before_id?: string | null;
      p_limit?: number | null;
    };
    returns: {
      follow_id: string;
      account_id: string;
      username: string;
      display_name: string;
      avatar_url: string;
      followed_at: string;
      viewer_status: string;
    }[];
  };
  get_home_circle: { args: Record<string, never>; returns: unknown | null };
  get_home_live: { args: Record<string, never>; returns: unknown | null };
  get_home_pulse: { args: { p_media: string }; returns: unknown | null };
  get_list_previews: {
    args: { p_list_ids: string[] | null; p_limit?: number | null };
    returns: { list_id: string; poster_path: string }[];
  };
  get_movie_social_proof: {
    args: { p_tmdb_id: number | null; p_limit?: number | null };
    returns: {
      account_id: string;
      username: string;
      display_name: string;
      avatar_url: string;
      watched: boolean;
      liked: boolean;
      watchlisted: boolean;
      reviewed: boolean;
      rating: number;
      total: number;
    }[];
  };
  get_review_stats: {
    args: { p_tmdb_id: number | null; p_username?: string | null };
    returns: { average: number; rated: number; total: number }[];
  };
  get_series_stats: {
    args: { p_tmdb_id: number | null };
    returns: { watched: number; liked: number; listed: number }[];
  };
  import_letterboxd: {
    args: { p_films: unknown | null };
    returns: unknown | null;
  };
  prune_account_data: { args: Record<string, never>; returns: unknown | null };
  refresh_film_stats: { args: Record<string, never>; returns: null };
  refresh_home_pulse: { args: Record<string, never>; returns: null };
  refresh_taste_neighbors: {
    args: {
      p_batch?: number | null;
      p_k?: number | null;
      p_item_cap?: number | null;
    };
    returns: number | null;
  };
  reorder_list_items: {
    args: { p_list_id: string | null; p_tmdb_ids: number[] | null };
    returns: null;
  };
  search_accounts: {
    args: { p_query: string | null; p_limit?: number | null };
    returns: {
      id: string;
      username: string;
      display_name: string;
      avatar_url: string;
      is_private: boolean;
      followers_count: number;
    }[];
  };
  search_lists: {
    args: { p_query: string | null; p_limit?: number | null };
    returns: {
      id: string;
      slug: string;
      title: string;
      poster_path: string;
      items_count: number;
      likes_count: number;
      owner_username: string;
      owner_display_name: string;
    }[];
  };
  search_reviews: {
    args: { p_query: string | null; p_limit?: number | null };
    returns: {
      id: string;
      content: string;
      is_spoiler: boolean;
      rating: number;
      likes_count: number;
      tmdb_id: number;
      title: string;
      poster_path: string;
      release_date: string;
      author_username: string;
      author_display_name: string;
      author_avatar_url: string;
    }[];
  };
  seed_apply_profiles: {
    args: { p_profiles: unknown | null };
    returns: number | null;
  };
  seed_backdate: { args: { p_ids: string[] | null }; returns: number | null };
  update_account: {
    args: {
      p_avatar_url?: string | null;
      p_bio?: string | null;
      p_display_name?: string | null;
      p_is_private?: boolean | null;
      p_username?: string | null;
      p_background_url?: string | null;
      p_location?: string | null;
      p_links?: string[] | null;
    };
    returns: {
      id: string;
      username: string | null;
      display_name: string | null;
      avatar_url: string | null;
      background_url: string | null;
      bio: string | null;
      is_private: boolean;
      is_active: boolean;
      deactivated_at: string | null;
      status: string | null;
      created_at: string;
      updated_at: string;
      location: string | null;
      links: string[];
    }[];
  };
}

export const DB_FUNCTIONS = {
  get_account_follow_counts: { kind: "set", args: [["p_account_id", "uuid"]] },
  get_account_follow_target: { kind: "set", args: [["p_user_id", "uuid"]] },
  get_account_follows: {
    kind: "set",
    args: [
      ["p_account_id", "uuid"],
      ["p_direction", "text"],
      ["p_before", "timestamp with time zone"],
      ["p_before_id", "uuid"],
      ["p_limit", "integer"],
    ],
  },
  get_home_circle: { kind: "scalar", args: [] },
  get_home_live: { kind: "scalar", args: [] },
  get_home_pulse: { kind: "scalar", args: [["p_media", "text"]] },
  get_list_previews: {
    kind: "set",
    args: [
      ["p_list_ids", "uuid[]"],
      ["p_limit", "integer"],
    ],
  },
  get_movie_social_proof: {
    kind: "set",
    args: [
      ["p_tmdb_id", "integer"],
      ["p_limit", "integer"],
    ],
  },
  get_review_stats: {
    kind: "set",
    args: [
      ["p_tmdb_id", "integer"],
      ["p_username", "text"],
    ],
  },
  get_series_stats: { kind: "set", args: [["p_tmdb_id", "integer"]] },
  import_letterboxd: { kind: "scalar", args: [["p_films", "jsonb"]] },
  prune_account_data: { kind: "scalar", args: [] },
  refresh_film_stats: { kind: "scalar", args: [] },
  refresh_home_pulse: { kind: "scalar", args: [] },
  refresh_taste_neighbors: {
    kind: "scalar",
    args: [
      ["p_batch", "integer"],
      ["p_k", "integer"],
      ["p_item_cap", "integer"],
    ],
  },
  reorder_list_items: {
    kind: "scalar",
    args: [
      ["p_list_id", "uuid"],
      ["p_tmdb_ids", "integer[]"],
    ],
  },
  search_accounts: {
    kind: "set",
    args: [
      ["p_query", "text"],
      ["p_limit", "integer"],
    ],
  },
  search_lists: {
    kind: "set",
    args: [
      ["p_query", "text"],
      ["p_limit", "integer"],
    ],
  },
  search_reviews: {
    kind: "set",
    args: [
      ["p_query", "text"],
      ["p_limit", "integer"],
    ],
  },
  seed_apply_profiles: { kind: "scalar", args: [["p_profiles", "jsonb"]] },
  seed_backdate: { kind: "scalar", args: [["p_ids", "uuid[]"]] },
  update_account: {
    kind: "set",
    args: [
      ["p_avatar_url", "text"],
      ["p_bio", "text"],
      ["p_display_name", "text"],
      ["p_is_private", "boolean"],
      ["p_username", "text"],
      ["p_background_url", "text"],
      ["p_location", "text"],
      ["p_links", "text[]"],
    ],
  },
} as const satisfies Record<
  keyof DbFunctions,
  {
    kind: "set" | "row" | "scalar";
    args: readonly (readonly [string, string])[];
  }
>;
