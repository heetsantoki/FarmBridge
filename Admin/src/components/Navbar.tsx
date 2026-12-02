import { Link, useNavigate, useLocation } from "react-router-dom";
import { HiOutlineBell } from "react-icons/hi";
import toast from "react-hot-toast";
import { LanguageSelector } from "../components/LanguageSelector";
import { useTranslation } from "../hooks/useTranslation";
import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { useRecoilValue } from "recoil";
import roleAtom from "../hooks/roleAtom";
import {
  User,
  LogOut,
  ChevronDown,
  Sparkles,
  MapPin,
  Menu as MenuIcon,
  X,
  ShoppingBag,
  Handshake,
  Star,
  Bell,
  CheckCheck,
} from "lucide-react";
import logo from "../assets/logo.png";
import { useLocationContext } from "../contexts/LocationContext";
import { motion, AnimatePresence } from "framer-motion";
import Menu from "./menu/Menu";

interface UserProfile {
  firstName?: string;
  lastName?: string;
  profilePhoto?: string;
  email?: string;
}

interface NotificationItem {
  _id: string;
  type: "order" | "negotiation" | "review" | "weather" | "system";
  title: string;
  message: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}

const Navbar = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const recoilRole = useRecoilValue(roleAtom);
  const role = recoilRole || localStorage.getItem("role") || "farmer";
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const token = localStorage.getItem("token") || localStorage.getItem("authToken");
  const profilePicUrl = user?.profilePhoto || "/default-avatar.png";
  const { selectedMarket, locationConfig } = useLocationContext();

  // Close mobile drawer on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname === '/' || location.pathname.includes('/farmer/') || location.pathname.includes('/buyer/')) {
      return;
    }

    const fetchUserProfile = async () => {
      if (!token) {
        window.location.href = "http://localhost:5173/login";
        return;
      }

      try {
        const response = await axios.get(
          "http://localhost:5000/api/user/profile",
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        setUser(response.data.user);
      } catch (error: any) {
        console.error("Error fetching profile:", error);
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("role");
          window.location.href = "http://localhost:5173/login";
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUserProfile();
  }, [navigate, token]);

  const fetchNotifications = async () => {
    if (!token) return;
    try {
      const res = await axios.get("http://localhost:5000/api/notifications", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications(res.data?.notifications || []);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch (err) {
      // ignore quietly on background poll
    }
  };

  useEffect(() => {
    if (!token || location.pathname === "/") return;
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, [token, location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleMarkAsRead = async (notif: NotificationItem) => {
    if (!notif.isRead && token) {
      try {
        await axios.put(
          `http://localhost:5000/api/notifications/${notif._id}/read`,
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setNotifications((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch (e) {
        // ignore
      }
    }
    setShowNotifications(false);
    if (notif.link) navigate(notif.link);
  };

  const handleMarkAllRead = async () => {
    if (!token || unreadCount === 0) return;
    try {
      await axios.put(
        "http://localhost:5000/api/notifications/read-all",
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success("All notifications marked as read");
    } catch (e) {
      toast.error("Failed to mark notifications read");
    }
  };

  const fullName = user?.firstName
    ? `${user.firstName} ${user.lastName || ""}`.trim()
    : role === "farmer"
    ? "Farmer Portal"
    : "Buyer Account";

  return (
    <>
      <header className="fixed top-0 left-0 w-full h-16 bg-[#FBF9F5] border-b border-[#E8E4DA] z-50 flex items-center justify-between px-3 sm:px-6 lg:px-8 transition-colors">
        {/* Left: Hamburger (Mobile/Tablet < 1024px) & Brand */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-1.5 sm:p-2 rounded-xl text-[#1A261D] hover:bg-[#F2EDE2] lg:hidden transition-colors"
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? (
              <X className="w-5 h-5 text-[#1E3F2D]" />
            ) : (
              <MenuIcon className="w-5 h-5 text-[#1E3F2D]" />
            )}
          </button>

          <Link to={role === "buyer" ? "/buyer-products" : "/home"} className="flex items-center space-x-1.5 sm:space-x-2 group">
            <img
              src={logo}
              alt="FarmBridge logo"
              className="h-8 w-8 sm:h-10 sm:w-10 object-contain transition-transform group-hover:scale-105"
            />
            <span className="text-xl sm:text-2xl font-bold tracking-tight text-[#163022] group-hover:text-[#234E37] transition-colors">
              FarmBridge
            </span>
          </Link>

          {/* Role Pill Badge */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EBF2EC] text-[#244C34] border border-[#D5E2D7] ml-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2E6845]"></span>
            {role === "farmer" ? "Farmer Producer" : role === "buyer" ? "Verified Buyer" : "Administrator"}
          </div>

          {/* Live APMC Pill */}
          <Link
            to="/apmc-prices"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold bg-[#EEF4EF] hover:bg-[#E2ECE4] text-[#1E3F2D] border border-[#CDE0D2] transition-colors shadow-soft-xs"
            title="Click to view live APMC Mandi rates"
          >
            <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#246A3E] flex-shrink-0" />
            <span className="max-w-[85px] sm:max-w-[130px] truncate">
              {selectedMarket?.name || locationConfig.district || "APMC Prices"}
            </span>
          </Link>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-3">
          {role !== "admin" && (
            <div className="hidden sm:block">
              <LanguageSelector />
            </div>
          )}

          {/* Notification Bell & Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => {
                setShowNotifications((prev) => !prev);
                if (!showNotifications) fetchNotifications();
              }}
              className="relative p-2 rounded-xl text-[#3A4B3F] hover:text-[#183B2B] hover:bg-[#F0ECE2] transition-colors"
              title="Notifications"
            >
              <HiOutlineBell className="text-xl" />
              {unreadCount > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#FBF9F5]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#2E6845]/50 ring-2 ring-[#FBF9F5]"></span>
              )}
            </button>

            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#FAF8F3] border border-[#E8E4DA] rounded-2xl shadow-xl z-50 overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-[#E8E4DA] bg-[#F2EDE2]/70 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#1E3F2D]" />
                      <span className="text-xs font-bold text-[#1A261D]">
                        Notifications {unreadCount > 0 && `(${unreadCount} new)`}
                      </span>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-semibold text-[#1E3F2D] hover:underline inline-flex items-center gap-1"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-[#EFECE3]">
                    {notifications.length === 0 ? (
                      <div className="py-10 px-4 text-center text-xs text-[#6F7A71]">
                        <Bell className="w-7 h-7 mx-auto text-[#B5BEB7] mb-2" />
                        All caught up! No notifications yet.
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <button
                          key={notif._id}
                          onClick={() => handleMarkAsRead(notif)}
                          className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-[#F2EDE2]/70 ${
                            !notif.isRead ? "bg-emerald-50/60" : "bg-white/60"
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
                              notif.type === "order"
                                ? "bg-blue-100 text-blue-700"
                                : notif.type === "negotiation"
                                ? "bg-amber-100 text-amber-700"
                                : notif.type === "review"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {notif.type === "order" ? (
                              <ShoppingBag className="w-4 h-4" />
                            ) : notif.type === "negotiation" ? (
                              <Handshake className="w-4 h-4" />
                            ) : notif.type === "review" ? (
                              <Star className="w-4 h-4" />
                            ) : (
                              <Sparkles className="w-4 h-4" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#1A261D] truncate">
                                {notif.title}
                              </span>
                              {!notif.isRead && (
                                <span className="w-2 h-2 rounded-full bg-emerald-600 flex-shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-[#5C6B5F] leading-snug mt-0.5 line-clamp-2">
                              {notif.message}
                            </p>
                            <span className="text-[10px] text-[#8B968D] mt-1 block">
                              {new Date(notif.createdAt).toLocaleString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* User Profile Pill & Dropdown */}
          <div className="dropdown dropdown-end">
            <div
              tabIndex={0}
              role="button"
              className="flex items-center gap-2 p-1 sm:p-1.5 sm:pr-2.5 rounded-xl hover:bg-[#F2EFE6] cursor-pointer transition-all border border-transparent hover:border-[#E4DFD3]"
            >
              <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-[#2E6845]/25 bg-[#EAE6DC] flex-shrink-0">
                <img
                  src={profilePicUrl}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80";
                  }}
                />
              </div>
              <div className="hidden md:flex flex-col text-left">
                <span className="text-xs font-bold text-[#1A261D] leading-tight max-w-[120px] truncate">
                  {fullName}
                </span>
                <span className="text-[10px] text-[#78857B] capitalize">
                  {role}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#78857B] hidden sm:inline" />
            </div>

            <ul
              tabIndex={0}
              className="mt-3 p-2 shadow-soft menu menu-sm dropdown-content bg-[#FAF8F3] border border-[#E8E4DA] rounded-2xl w-52 z-50 divide-y divide-[#EFECE3]"
            >
              <div className="px-3 py-2 text-xs text-[#6F7A71]">
                Signed in as <strong className="text-[#1A261D] block truncate">{user?.email || fullName}</strong>
              </div>
              <div className="py-1">
                <Link to="/profile" className="flex items-center gap-2 px-3 py-2 rounded-lg text-[#2A3B30] hover:bg-[#F2EEE4] transition-colors">
                  <User className="w-4 h-4 text-[#2E6845]" />
                  <span>My Profile</span>
                </Link>
                <Link to="/apmc-prices" className="flex items-center gap-2 px-3 py-2 rounded-lg text-[#2A3B30] hover:bg-[#F2EEE4] transition-colors">
                  <MapPin className="w-4 h-4 text-[#2E6845]" />
                  <span>{t('menu.apmc') || "APMC Mandi Prices"}</span>
                </Link>
              </div>
              <div className="pt-1">
                <button
                  onClick={() => {
                    localStorage.clear();
                    window.location.href = "http://localhost:5173/login";
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-rose-700 hover:bg-rose-50 transition-colors text-left"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out</span>
                </button>
              </div>
            </ul>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Navigation (< 1024px) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <div className="fixed inset-0 top-16 z-50 lg:hidden">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            />
            {/* Drawer */}
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.25 }}
              className="relative w-[280px] max-w-[85vw] h-[calc(100vh-4rem)] bg-[#FAF8F3] border-r border-[#E8E4DA] p-4 overflow-y-auto shadow-soft-xl"
            >
              <Menu />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
