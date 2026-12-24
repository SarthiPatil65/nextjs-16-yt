import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  posts: defineTable({
    title: v.string(),
    body: v.string(),
    authorId: v.string(),
    authorName: v.optional(v.string()),
    authorEmail: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    imageUrl: v.optional(v.string()),
    imageKey: v.optional(v.string()),
    imageFormat: v.optional(v.string()),
    imageSizeBytes: v.optional(v.number()),
    imageWidth: v.optional(v.number()),
    imageHeight: v.optional(v.number()),
    storageProvider: v.optional(
      v.union(
        v.literal("rustfs"),
        v.literal("cloudflare-r2"),
        v.literal("convex"),
      ),
    ),
    published: v.optional(v.boolean()),
    reviewStatus: v.optional(
      v.union(
        v.literal("pending_review"),
        v.literal("approved"),
        v.literal("rejected"),
      ),
    ),
    sharingEnabled: v.optional(v.boolean()),
    adminReviewNote: v.optional(v.string()),
    reviewedBy: v.optional(v.string()),
    reviewedAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_author", ["authorId"])
    .index("by_reviewStatus", ["reviewStatus"])
    .searchIndex("search_title", {
      searchField: "title",
    })
    .searchIndex("search_body", {
      searchField: "body",
    }),
  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.string(),
    authorName: v.string(),
    body: v.string(),
  }).index("by_post", ["postId"]),
  userProfiles: defineTable({
    userId: v.string(),
    email: v.string(),
    name: v.string(),
    bio: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    role: v.union(v.literal("admin"), v.literal("user")),
    canUploadBlogs: v.optional(v.boolean()),
    canShareBlogs: v.optional(v.boolean()),
    maxImageUploadSizeBytes: v.optional(v.number()),
    imagePreset: v.optional(
      v.union(
        v.literal("compact"),
        v.literal("balanced"),
        v.literal("high"),
      ),
    ),
    maxImageWidth: v.optional(v.number()),
    maxImageHeight: v.optional(v.number()),
    avifQuality: v.optional(v.number()),
    profileCompleted: v.optional(v.boolean()),
    requireLoginApproval: v.optional(v.boolean()),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_email", ["email"])
    .index("by_role", ["role"]),
  siteSettings: defineTable({
    key: v.string(),
    allowUserBlogUpload: v.boolean(),
    allowUserBlogSharing: v.boolean(),
    maxImageUploadSizeBytes: v.number(),
    imagePreset: v.union(
      v.literal("compact"),
      v.literal("balanced"),
      v.literal("high"),
    ),
    maxImageWidth: v.number(),
    maxImageHeight: v.number(),
    avifQuality: v.number(),
    updatedBy: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),
  accountRequests: defineTable({
    name: v.string(),
    email: v.string(),
    reason: v.optional(v.string()),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("rejected"),
    ),
    adminNote: v.optional(v.string()),
    accountCreated: v.optional(v.boolean()),
    reviewedBy: v.optional(v.string()),
    reviewedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_status", ["status"]),
  loginRequests: defineTable({
    userId: v.string(),
    email: v.string(),
    name: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("rejected"),
    ),
    adminNote: v.optional(v.string()),
    reviewedBy: v.optional(v.string()),
    reviewedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_email", ["email"])
    .index("by_status", ["status"]),
});
