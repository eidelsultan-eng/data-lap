// List of all possible permissions
const ALL_PERMISSIONS = [
    "patients", "patients_requests", "global_search", "Results", "price_query", "Tests",
    "contracts", "lab_to_lab", "packages", "house_visit", "medical_diagnostic", "tests_profiles", "test_precaution",
    "microscope_turnaround", "manual_calculations", "iso_standard", "inventory_management", "all_patients", "cash_tally", "services_report",
    "doctor_profile", "house_visit_report", "privacy_policy", "subscription",
    "ai_patients_turnaround", "gahar_standard_btn", "new_patient_order", "new_patient",
    "book_house_visit", "add_new_test", "edit_turnaround_time", "new_contract", "medical_diagnostic_btn", "search_patients_orders",
    "notification", "received_notifications", "dms_chat_ai", 'microscope_analysis', "record_results",
    "ceo_dashboard", "global_search_branches", "update_patient_any_branch", "view_out_patient_details", "delete_in_branch_orders",
    "delete_out_branch_orders", "add_contract", "add_ltl_price_list", "edit_test_price", "edit_min_price", "add_contract_price_list", "delete_contract",
    "view_contract_details", "edit_reference_ranges", "manage_calculations", "manage_comments", "record_results_ai_on", "delete_patient", "send_out", "new_updates", "authenticate_order", "complete_results", "branch_manager", "refund_order",



];

// Fetch permissions for the current user (by email)
async function getUserPermissions(userId) {
    // RETURN ALL PERMISSIONS FOR PERSONAL USE
    return new Proxy({}, {
        get: (target, prop) => true
    });
}


// Hide or show menu items based on permissions object
function applyPermissionsToMenu(permissions) {
    const permissionMap = {
        patients: 'patientsText',
        results: 'resultsText',
        tests: 'testsText',
        inventory: 'inventoryManagementText',
        employees: 'employeesText',
        admin: 'adminPanelText',
        // Add more as needed
    };

    Object.entries(permissionMap).forEach(([permKey, elementId]) => {
        const el = document.getElementById(elementId)?.closest('li');
        if (el) {
            if (permissions[permKey] === false) {
                el.classList.add('disabled-menu');
                el.setAttribute('data-disabled', 'true');
            } else {
                el.classList.remove('disabled-menu');
                el.removeAttribute('data-disabled');
            }
        }
    });
}

// Call this after user login in homepage.js
async function enforceUserPermissions(userEmail) {
    const perms = await getUserPermissions(userEmail);
    applyPermissionsToMenu(perms);
    return perms; // <-- Add this line
}

// Export for use in homepage.html
window.enforceUserPermissions = enforceUserPermissions;




