# Avezun Colour Contrast Verification (WCAG 2.2 AA)

Required minimums:

- Normal text (< 24 px regular, < 18.66 px bold): **4.5:1**
- Large text (>= 24 px regular or >= 18.66 px bold): **3.0:1**
- UI component boundaries & focus indicators: **3.0:1**

## Measured Contrast Table

### Light Surfaces

| Foreground                   | Background                 | Ratio       | Threshold | Status               | Usage                                               |
| ---------------------------- | -------------------------- | ----------- | --------- | -------------------- | --------------------------------------------------- |
| `--text` (`#1D1D1F`)         | `--bg` (`#FFFFFF`)         | **16.83:1** | 4.5:1     | PASS                 | Primary headlines, body, nav links                  |
| `--text` (`#1D1D1F`)         | `--bg-alt` (`#F5F5F7`)     | **15.46:1** | 4.5:1     | PASS                 | Text on soft grey bands & cards                     |
| `--text` (`#1D1D1F`)         | `--bg-raised` (`#FBFBFD`)  | **16.28:1** | 4.5:1     | PASS                 | Text on raised light cards                          |
| `--text-2` (`#6E6E73`)       | `--bg` (`#FFFFFF`)         | **5.07:1**  | 4.5:1     | PASS                 | Body copy, eyebrows, table labels                   |
| `--text-2` (`#6E6E73`)       | `--bg-alt` (`#F5F5F7`)     | **4.66:1**  | 4.5:1     | PASS                 | Secondary copy on `#F5F5F7` bands                   |
| `--text-2` (`#6E6E73`)       | `--bg-raised` (`#FBFBFD`)  | **4.91:1**  | 4.5:1     | PASS                 | Secondary copy on raised cards                      |
| `--text-3` (`#86868B`)       | `--bg` (`#FFFFFF`)         | **3.62:1**  | 3.0:1     | PASS (large/UI only) | Large step numerals & decorative dividers only      |
| `--link` (`#0066CC`)         | `--bg` (`#FFFFFF`)         | **5.57:1**  | 4.5:1     | PASS                 | Light-surface text links                            |
| `--link` (`#0066CC`)         | `--bg-alt` (`#F5F5F7`)     | **5.11:1**  | 4.5:1     | PASS                 | Text links on `#F5F5F7` bands                       |
| `#FFFFFF`                    | `--blue` (`#0071E3`)       | **4.70:1**  | 4.5:1     | PASS                 | Primary pill button text & icons                    |
| `#FFFFFF`                    | `--blue-hover` (`#0068D1`) | **5.38:1**  | 4.5:1     | PASS                 | Primary pill hover (adjusted from `#0077ED` 4.32:1) |
| `#FFFFFF`                    | `--blue-press` (`#006EDB`) | **4.94:1**  | 4.5:1     | PASS                 | Primary pill pressed state                          |
| `--line-control` (`#86868B`) | `--bg` (`#FFFFFF`)         | **3.62:1**  | 3.0:1     | PASS                 | Input, checkbox, radio & select boundaries          |
| `--line-control` (`#86868B`) | `--bg-alt` (`#F5F5F7`)     | **3.33:1**  | 3.0:1     | PASS                 | Control boundaries inside `#F5F5F7` cards           |
| `--blue` (`#0071E3`)         | `--bg` (`#FFFFFF`)         | **4.70:1**  | 3.0:1     | PASS                 | 2px focus ring on light backgrounds                 |

### Dark Surfaces

| Foreground                        | Background                | Ratio       | Threshold | Status | Usage                                              |
| --------------------------------- | ------------------------- | ----------- | --------- | ------ | -------------------------------------------------- |
| `--text-inv` (`#F5F5F7`)          | `--bg-dark` (`#000000`)   | **19.29:1** | 4.5:1     | PASS   | Headlines & primary text on black bands            |
| `--text-inv` (`#F5F5F7`)          | `--bg-dark-2` (`#1D1D1F`) | **15.46:1** | 4.5:1     | PASS   | Text on dark cards & emphasised pricing card       |
| `--text-inv` (`#F5F5F7`)          | `--bg-dark-3` (`#2C2C2E`) | **12.80:1** | 4.5:1     | PASS   | Text on elevated dark surfaces                     |
| `--text-inv-2` (`#A1A1A6`)        | `--bg-dark` (`#000000`)   | **8.16:1**  | 4.5:1     | PASS   | Secondary copy on black bands                      |
| `--text-inv-2` (`#A1A1A6`)        | `--bg-dark-2` (`#1D1D1F`) | **6.54:1**  | 4.5:1     | PASS   | Secondary copy on dark cards                       |
| `--text-inv-2` (`#A1A1A6`)        | `--bg-dark-3` (`#2C2C2E`) | **5.42:1**  | 4.5:1     | PASS   | Secondary copy on `#2C2C2E`                        |
| `--link-dark` (`#2997FF`)         | `--bg-dark` (`#000000`)   | **6.96:1**  | 4.5:1     | PASS   | Dark-surface text links                            |
| `--link-dark` (`#2997FF`)         | `--bg-dark-2` (`#1D1D1F`) | **5.58:1**  | 4.5:1     | PASS   | Dark-card text links                               |
| `--line-dark-control` (`#6E6E73`) | `--bg-dark-2` (`#1D1D1F`) | **3.32:1**  | 3.0:1     | PASS   | Dark-surface form control boundaries               |
| `--blue` (`#0071E3`)              | `#FFFFFF` (focus halo)    | **4.70:1**  | 3.0:1     | PASS   | 2px blue focus ring with white offset halo on dark |

### Semantic Status Pairs (Light & Dark)

| Foreground                   | Background                      | Ratio      | Threshold | Status | Usage                                              |
| ---------------------------- | ------------------------------- | ---------- | --------- | ------ | -------------------------------------------------- |
| `--success` (`#167432`)      | `--bg` (`#FFFFFF`)              | **5.87:1** | 4.5:1     | PASS   | Adjusted from `#1D8A3E` (`4.41:1`) to exceed 4.5:1 |
| `--success` (`#167432`)      | `--success-bg` (`#E8F5EC`)      | **5.23:1** | 4.5:1     | PASS   | Light success badge & toast text                   |
| `--error` (`#D70015`)        | `--bg` (`#FFFFFF`)              | **5.38:1** | 4.5:1     | PASS   | Light error text & validation message              |
| `--error` (`#D70015`)        | `--error-bg` (`#FCEAEB`)        | **4.64:1** | 4.5:1     | PASS   | Light error badge & toast text                     |
| `--warning` (`#8A5A00`)      | `--bg` (`#FFFFFF`)              | **5.93:1** | 4.5:1     | PASS   | Light warning inline text                          |
| `--warning` (`#8A5A00`)      | `--warning-bg` (`#FAF1DF`)      | **5.28:1** | 4.5:1     | PASS   | Light warning badge & toast text                   |
| `--success-dark` (`#4ADE80`) | `--success-dark-bg` (`#0D2616`) | **9.23:1** | 4.5:1     | PASS   | Dark stage success badge & toast                   |
| `--error-dark` (`#FF6B6B`)   | `--error-dark-bg` (`#2D1214`)   | **6.26:1** | 4.5:1     | PASS   | Dark stage error badge & toast                     |
| `--warning-dark` (`#F6C15C`) | `--warning-dark-bg` (`#2B200B`) | **9.66:1** | 4.5:1     | PASS   | Dark stage warning badge & toast                   |

## Contrast Fixes Applied

1. `#0077ED` on hover with white text measures `4.32:1` (below 4.5:1 for 17px button text); darkened `--blue-hover` to `#0068D1` (`5.38:1`).
2. `#1D8A3E` on `#FFFFFF` measures `4.41:1` (and `3.93:1` on `#E8F5EC`); darkened `--success` to `#167432` (`5.87:1` on `#FFFFFF`, `5.23:1` on `#E8F5EC`).
3. `--text-3` (`#86868B`) measures `3.62:1` on `#FFFFFF` and is restricted strictly to large numerals (>= 24px) and non-body decorative elements.
