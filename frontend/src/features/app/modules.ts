import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import ShoppingBasketOutlinedIcon from "@mui/icons-material/ShoppingBasketOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import type { SvgIconComponent } from "@mui/icons-material";

export interface ModuleDestination {
  id: string;
  label: string;
  icon: SvgIconComponent;
  path?: "/" | "/groceries" | "/tasks" | "/study-planner";
}

export const moduleDestinations: ModuleDestination[] = [
  {
    id: "family-calendar",
    label: "Calendar",
    icon: CalendarMonthIcon,
    path: "/",
  },
  { id: "tasks", label: "Tasks", icon: TaskAltIcon, path: "/tasks" },
  { id: "shop-cook", label: "Shop & Cook", icon: ShoppingBasketOutlinedIcon, path: "/groceries" },
  { id: "study-planner", label: "Study Planner", icon: SchoolOutlinedIcon, path: "/study-planner" },
];
