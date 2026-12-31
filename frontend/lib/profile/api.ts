import { apiFetch } from "@/lib/api";

export type ProfilePicture =
    | "tomato"
    | "blueberry"
    | "watermelon"
    | "grape"
    | "fox"
    | "monkey"
    | "cat";

export type Sex = "male" | "female" | "other";

export type ProfileDietRestriction = {
    id: number;
    name: string;
    is_custom: boolean;
};

export type ProfileDietaryPlan = {
    id: number;
    name: string;
    is_custom: boolean;
};

export type Profile = {
    first_name: string | null;
    last_name: string | null;
    date_of_birth: string | null;
    sex: Sex | null;
    height: number | null;
    weight: number | null;
    activity_level: number | null;
    profile_picture: ProfilePicture | null;
    diet_restrictions: ProfileDietRestriction[];
    dietary_plans: ProfileDietaryPlan[];
};

export type ProfileUpdate = {
    first_name?: string;
    last_name?: string;
    date_of_birth?: string;
    sex?: Sex;
    height?: number;
    weight?: number;
    activity_level?: number;
    profile_picture?: ProfilePicture;
};

export type ProfileDietRestrictionsUpdate = {
    diet_restriction_ids: number[];
    custom_names: string[];
};

export type ProfileDietaryPlansUpdate = {
    dietary_plan_ids: number[];
    custom_names: string[];
};

// General profile get + update

export async function getProfile(): Promise<Profile> {
    return apiFetch("/api/v1/profile/");
}

export async function updateProfile(
    profile: ProfileUpdate
): Promise<Profile> {
    return apiFetch("/api/v1/profile/", {
        method: "PATCH",
        body: JSON.stringify(profile),
    });
}

// Diet Restrictions + Plans, they have their own functions for updating and therefore are implemented separately

export async function updateProfileDietRestrictions(
    restrictions: ProfileDietRestrictionsUpdate
): Promise<Profile> {
    return apiFetch("/api/v1/profile/diet-restrictions", {
        method: "PUT",
        body: JSON.stringify(restrictions),
    });
}

export async function updateProfileDietaryPlans(
    plans: ProfileDietaryPlansUpdate
): Promise<Profile> {
    return apiFetch("/api/v1/profile/dietary-plans", {
        method: "PUT",
        body: JSON.stringify(plans),
    });
}
