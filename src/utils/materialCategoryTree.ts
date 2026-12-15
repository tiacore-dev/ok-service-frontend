import type { IMaterialCategory } from "../interfaces/materialCategories/IMaterialCategory";
import type { IMaterialsListColumn } from "../interfaces/materials/IMaterialsList";

export type MaterialsTreeRow =
  | {
      key: string;
      name: string;
      kind: "category";
      category: IMaterialCategory;
      children?: MaterialsTreeRow[];
    }
  | {
      key: string;
      name: string;
      kind: "uncategorized";
      children?: MaterialsTreeRow[];
    }
  | {
      key: string;
      name: string;
      kind: "material";
      material: IMaterialsListColumn;
      categoryPath: string;
      children?: never;
    }
  | {
      key: string;
      name: string;
      kind: "tree-status";
      scope: "category" | "uncategorized";
      categoryId?: string;
      status: "loading" | "error" | "empty" | "more";
      children?: never;
    };

export interface MaterialCategoryTreeRow extends IMaterialCategory {
  key: string;
  children?: MaterialCategoryTreeRow[];
}

interface MaterialCategoryNode extends IMaterialCategory {
  key: string;
  children: MaterialCategoryNode[];
}

export interface MaterialCategoryOption {
  title: string;
  value: string;
  disabled: boolean;
  children?: MaterialCategoryOption[];
}

const collator = new Intl.Collator("ru", {
  sensitivity: "base",
  numeric: true,
});

const compareNames = (a: { name: string }, b: { name: string }) =>
  collator.compare(a.name, b.name);

const buildCategoryNodes = (
  categories: IMaterialCategory[],
): MaterialCategoryNode[] => {
  const nodes = new Map<string, MaterialCategoryNode>();
  categories.forEach((category) => {
    if (category.material_category_id) {
      nodes.set(category.material_category_id, {
        ...category,
        key: category.material_category_id,
        children: [],
      });
    }
  });

  const roots: MaterialCategoryNode[] = [];
  nodes.forEach((node) => {
    const visited = new Set([node.key]);
    let parentId = node.parent_id;
    let cyclic = false;

    while (parentId && nodes.has(parentId)) {
      if (visited.has(parentId)) {
        cyclic = true;
        break;
      }
      visited.add(parentId);
      parentId = nodes.get(parentId)!.parent_id;
    }

    const parent =
      node.parent_id && !cyclic ? nodes.get(node.parent_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  });

  const sort = (siblings: MaterialCategoryNode[]) => {
    siblings.sort(compareNames);
    siblings.forEach((node) => sort(node.children));
  };
  sort(roots);
  return roots;
};

export const buildMaterialCategoryTree = (
  categories: IMaterialCategory[],
): MaterialCategoryTreeRow[] => {
  const toRows = (nodes: MaterialCategoryNode[]): MaterialCategoryTreeRow[] =>
    nodes.map((node) => ({
      ...node,
      ...(node.children.length ? { children: toRows(node.children) } : {}),
    }));

  return toRows(buildCategoryNodes(categories));
};

export const getMaterialCategoryPath = (
  material: IMaterialsListColumn,
  categories: IMaterialCategory[],
): string => {
  if (material.category_path?.length) {
    return material.category_path.map((item) => item.name).join(" → ");
  }

  const categoryMap = new Map(
    categories.map((category) => [category.material_category_id, category]),
  );
  const path: string[] = [];
  const visited = new Set<string>();
  let categoryId = material.category_id;
  while (categoryId && !visited.has(categoryId)) {
    visited.add(categoryId);
    const category = categoryMap.get(categoryId);
    if (!category) break;
    path.unshift(category.name);
    categoryId = category.parent_id ?? undefined;
  }
  return path.join(" → ");
};

export const buildMaterialsTree = (
  categories: IMaterialCategory[],
  materials: IMaterialsListColumn[],
  searchActive: boolean,
): MaterialsTreeRow[] => {
  const knownCategories = new Map(
    categories.map((category) => [category.material_category_id, category]),
  );
  materials.forEach((material) => {
    let parentId: string | null = null;
    material.category_path?.forEach((pathItem) => {
      if (!knownCategories.has(pathItem.id)) {
        knownCategories.set(pathItem.id, {
          material_category_id: pathItem.id,
          name: pathItem.name,
          parent_id: parentId,
        });
      }
      parentId = pathItem.id;
    });
  });

  const completeCategories = Array.from(knownCategories.values());
  const categoryNodes = buildCategoryNodes(completeCategories);
  const nodesById = new Map<string, MaterialsTreeRow>();

  const convertCategory = (node: MaterialCategoryNode): MaterialsTreeRow => {
    const row: MaterialsTreeRow = {
      key: `category-${node.key}`,
      name: node.name,
      kind: "category",
      category: node,
      children: node.children.map(convertCategory),
    };
    nodesById.set(node.key, row);
    return row;
  };

  const roots = categoryNodes.map(convertCategory);
  const uncategorizedChildren: MaterialsTreeRow[] = [];

  materials.forEach((material) => {
    const materialRow: MaterialsTreeRow = {
      key: `material-${material.material_id ?? material.key}`,
      name: material.name,
      kind: "material",
      material,
      categoryPath: getMaterialCategoryPath(material, completeCategories),
    };
    const category = material.category_id
      ? nodesById.get(material.category_id)
      : undefined;

    if (category?.kind === "category") {
      (category.children ??= []).push(materialRow);
    } else {
      uncategorizedChildren.push(materialRow);
    }
  });

  const pruneEmptyCategories = (rows: MaterialsTreeRow[]): MaterialsTreeRow[] =>
    rows.flatMap<MaterialsTreeRow>((row): MaterialsTreeRow[] => {
      if (row.kind !== "category") return [row];
      row.children = pruneEmptyCategories(row.children ?? []);
      return row.children.length ? [row] : [];
    });

  const categoryRows = searchActive ? pruneEmptyCategories(roots) : roots;
  const showUncategorized = !searchActive || uncategorizedChildren.length > 0;
  if (!showUncategorized) return categoryRows;

  return [
    ...categoryRows,
    {
      key: "uncategorized",
      name: "Без категории",
      kind: "uncategorized",
      ...(uncategorizedChildren.length
        ? { children: uncategorizedChildren }
        : {}),
    },
  ];
};

export const expandableMaterialTreeKeys = (
  rows: MaterialsTreeRow[],
): string[] =>
  rows.flatMap((row) =>
    row.children?.length
      ? [row.key, ...expandableMaterialTreeKeys(row.children)]
      : [],
  );

export const getMaterialCategoryDescendantIds = (
  categories: IMaterialCategory[],
  categoryId: string,
): Set<string> => {
  const children = new Map<string, string[]>();
  categories.forEach((category) => {
    if (category.parent_id) {
      const siblings = children.get(category.parent_id) ?? [];
      siblings.push(category.material_category_id);
      children.set(category.parent_id, siblings);
    }
  });

  const descendants = new Set<string>();
  const pending = [...(children.get(categoryId) ?? [])];
  while (pending.length) {
    const id = pending.pop()!;
    if (descendants.has(id)) continue;
    descendants.add(id);
    pending.push(...(children.get(id) ?? []));
  }
  return descendants;
};

export const canMoveMaterialCategory = (
  categories: IMaterialCategory[],
  categoryId: string,
  parentId: string | null,
): boolean => {
  const category = categories.find(
    (item) => item.material_category_id === categoryId,
  );
  if (
    !category ||
    category.deleted ||
    (category.parent_id ?? null) === parentId
  ) {
    return false;
  }
  if (parentId === null) return true;
  const parent = categories.find(
    (item) => item.material_category_id === parentId,
  );
  return Boolean(
    parent &&
      !parent.deleted &&
      !getMaterialCategoryDescendantIds(categories, categoryId).has(parentId),
  );
};

export const canMoveMaterial = (
  categories: IMaterialCategory[],
  material: IMaterialsListColumn,
  categoryId: string | null,
): boolean => {
  if (!material.material_id || (material.category_id ?? null) === categoryId) {
    return false;
  }
  if (categoryId === null) return Boolean(material.category_id);
  const category = categories.find(
    (item) => item.material_category_id === categoryId,
  );
  return Boolean(category && !category.deleted);
};

export const materialCategoryOptions = (
  categories: IMaterialCategory[],
  excludedIds = new Set<string>(),
): MaterialCategoryOption[] => {
  const convert = (nodes: MaterialCategoryNode[]): MaterialCategoryOption[] =>
    nodes.flatMap((node) => {
      if (excludedIds.has(node.key)) return [];
      return [
        {
          title: node.name,
          value: node.key,
          disabled: Boolean(node.deleted),
          children: convert(node.children),
        },
      ];
    });

  return convert(buildCategoryNodes(categories));
};
