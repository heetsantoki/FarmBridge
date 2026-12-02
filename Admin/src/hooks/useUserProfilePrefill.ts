import { useEffect, useState } from "react";
import axios from "axios";

export interface UserProfilePrefill {
  fullName: string;
  email: string;
  phone: string;
  state: string;
  country: string;
  addressSummary: string;
  loaded: boolean;
}

export const useUserProfilePrefill = (): UserProfilePrefill => {
  const [profile, setProfile] = useState<UserProfilePrefill>({
    fullName: "",
    email: "",
    phone: "",
    state: "",
    country: "",
    addressSummary: "",
    loaded: false,
  });

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setProfile((prev) => ({ ...prev, loaded: true }));
      return;
    }

    let cancelled = false;
    axios
      .get("http://localhost:5000/api/user/profile", {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (cancelled) return;
        const u = res.data?.user || {};
        const fullName = `${u.firstName || ""} ${u.lastName || ""}`.trim();
        const addressSummary = [u.state, u.country].filter(Boolean).join(", ");
        setProfile({
          fullName,
          email: u.email || "",
          phone: u.phone || "",
          state: u.state || "",
          country: u.country || "",
          addressSummary,
          loaded: true,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setProfile((prev) => ({ ...prev, loaded: true }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return profile;
};
