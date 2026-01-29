document.getElementById('logoutBtn').addEventListener('click', async (e) => {
    e.preventDefault();

    if (auth.currentUser) {
        const email = auth.currentUser.email;

        if (localStorage.getItem('isPersonalUse') !== 'true') {
            // Record logout action first
            await recordLoginAction(email, 'logout');

            // --- Save today's total working hours and update monthly total ---
            await saveTodayTotalHours(email);

            // Then update the lastlogout field and status
            await db.collection('employees').doc(email).update({
                lastlogout: firebase.firestore.Timestamp.fromDate(new Date()),
                status: 'logged out'
            });
        }

        // Finally sign out
        await auth.signOut();
        window.location.href = 'Login.html';
    } else {
        await auth.signOut();
        window.location.href = 'Login.html';
    }
});

async function recordLoginAction(email, action) {
    try {
        const employeeRef = db.collection('employees').doc(email.toLowerCase());

        // Use local timestamp
        const nowTimestamp = firebase.firestore.Timestamp.fromDate(new Date());

        // Add to login history subcollection
        await employeeRef.collection('login_history').add({
            action: action,
            timestamp: nowTimestamp,
            deviceInfo: navigator.userAgent
        });

        // Also store in daily summary
        const today = new Date();
        const dateKey = today.toISOString().split('T')[0];
        const dailyLogRef = employeeRef.collection('daily_logins').doc(dateKey);

        await dailyLogRef.set({
            date: dateKey,
            lastUpdated: nowTimestamp
        }, { merge: true });

        if (action === 'Login.html') {
            await dailyLogRef.update({
                logins: firebase.firestore.FieldValue.arrayUnion(nowTimestamp)
            });
        } else {
            await dailyLogRef.update({
                logouts: firebase.firestore.FieldValue.arrayUnion(nowTimestamp)
            });
        }

        // --- Calculate daily total (hours, minutes, seconds) ---
        const startOfDay = new Date(dateKey + 'T00:00:00');
        const endOfDay = new Date(dateKey + 'T23:59:59');
        const historySnap = await employeeRef.collection('login_history')
            .where('timestamp', '>=', firebase.firestore.Timestamp.fromDate(startOfDay))
            .where('timestamp', '<=', firebase.firestore.Timestamp.fromDate(endOfDay))
            .orderBy('timestamp')
            .get();

        let lastLoginTime = null;
        let totalMs = 0;

        historySnap.forEach(doc => {
            const entry = doc.data();
            if (entry.action === 'Login.html') {
                lastLoginTime = entry.timestamp.toDate();
            } else if (entry.action === 'logout' && lastLoginTime) {
                const logoutTime = entry.timestamp.toDate();
                totalMs += logoutTime - lastLoginTime;
                lastLoginTime = null;
            }
        });

        // If last action is login and no logout yet, add time till now
        if (lastLoginTime) {
            totalMs += new Date() - lastLoginTime;
        }

        const totalSeconds = Math.floor(totalMs / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        await dailyLogRef.set({
            daily_total: {
                hours: hours,
                minutes: minutes,
                seconds: seconds
            }
        }, { merge: true });

    } catch (error) {
        console.error("Error recording login action:", error);
    }
}




async function saveTodayTotalHours(email) {
    const dbRef = db.collection('employees').doc(email.toLowerCase());
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const monthStr = dateStr.slice(0, 7);

    // Get today's login history
    const startOfDay = new Date(dateStr + 'T00:00:00');
    const endOfDay = new Date(dateStr + 'T23:59:59');
    const historySnap = await dbRef.collection('login_history')
        .where('timestamp', '>=', firebase.firestore.Timestamp.fromDate(startOfDay))
        .where('timestamp', '<=', firebase.firestore.Timestamp.fromDate(endOfDay))
        .orderBy('timestamp')
        .get();

    let firstLogin = null;
    let lastLogout = null;
    historySnap.forEach(doc => {
        const entry = doc.data();
        if (entry.action === 'Login.html' && !firstLogin) {
            firstLogin = entry.timestamp.toDate();
        }
        if (entry.action === 'logout') {
            lastLogout = entry.timestamp.toDate();
        }
    });

    let totalHoursStr = "0h 0m";
    let totalMinutes = 0;
    if (firstLogin && lastLogout) {
        const diffMs = lastLogout - firstLogin;
        const diffMins = Math.round(diffMs / 60000);
        const hours = Math.floor(diffMins / 60);
        const mins = diffMins % 60;
        totalHoursStr = `${hours}h ${mins}m`;
        totalMinutes = diffMins;
    }

    // Get all days except 'total' and sum their working hours
    const totalHoursDoc = await dbRef.collection('total_working_hours').doc(monthStr).get();
    let totalHoursData = totalHoursDoc.exists ? totalHoursDoc.data() : {};
    let sumMinutes = 0;
    // Add today's minutes to the object for calculation
    totalHoursData[dateStr] = totalHoursStr;
    for (const [key, value] of Object.entries(totalHoursData)) {
        if (key !== "total" && /^\d{4}-\d{2}-\d{2}$/.test(key) && typeof value === "string") {
            const match = value.match(/(\d+)h\s*(\d+)m/);
            if (match) {
                sumMinutes += parseInt(match[1]) * 60 + parseInt(match[2]);
            }
        }
    }

    // Format total as "Xh Ym"
    const totalHours = Math.floor(sumMinutes / 60);
    const totalMins = sumMinutes % 60;
    const totalStr = `${totalHours}h ${totalMins}m`;

    // Save to Firestore
    await dbRef.collection('total_working_hours').doc(monthStr)
        .set({ [dateStr]: totalHoursStr, total: totalStr }, { merge: true });
}








