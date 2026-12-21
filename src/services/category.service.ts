
import "server-only";

import { prisma } from "@/lib/prisma";

export async function getActiveCategories() {
  "use cache";

  return prisma.category.findMany({
    where: {
      isActive: true,
    },
    orderBy: {
      position: "asc",
    },
    include: {
      templates: {
        where: {
          isActive: true,
        },
        orderBy: {
          position: "asc",
        },
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          previewImageKey: true,
          targetAudience: true,
        },
      },
    },
  });
}

export async function getCategoryBySlug(slug: string) {
  "use cache";
  return prisma.category.findFirst({
    where: {
      slug,
      isActive: true,
    },
    include: {
      templates: {
        where: {
          isActive: true,
        },
        orderBy: {
          position: "asc",
        },
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          previewImageKey: true,
          targetAudience: true,
        },
      },
    },
  });
}
