//Global variables
let currentUser = null;
let students = [];
let rooms = [];
let attendanceRecords = [];
let dashboardRefreshInterval;

// Show Create Account Modal
function showCreateAccount() {
    const modal = document.getElementById('createAccountModal');
    modal.style.display = 'block';
}

// Close Create Account Modal
function closeCreateAccountModal() {
    const modal = document.getElementById('createAccountModal');
    modal.style.display = 'none';
    document.getElementById('createAccountForm').reset();
}

// Create New Account
document.getElementById('createAccountForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const studentId = document.getElementById('newStudentId').value;
    const fullName = document.getElementById('newFullName').value;
    const email = document.getElementById('newEmail').value;
    const phone = document.getElementById('newPhone').value;
    const password = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('newConfirmPassword').value;

    // Basic validation
    if (password !== confirmPassword) {
        showMessage('Passwords do not match', 'error');
        return;
    }

    if (password.length < 6) {
        showMessage('Password must be at least 6 characters long', 'error');
        return;
    }

    const formData = {
        student_id: studentId,
        full_name: fullName,
        email: email,
        phone: phone,
        password: password
    };

    showMessage('Creating your account...', 'info');
    
    fetch('/api/create-account', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showMessage(data.message, 'success');
            closeCreateAccountModal();
            // Pre-fill the login form
            document.getElementById('username').value = studentId;
            document.getElementById('userType').value = 'student';
            // Show success message with instructions
            showMessage('Account created! Please login with your Student ID and complete your profile.', 'success');
        } else {
            showMessage(data.message, 'error');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        showMessage('Account creation failed', 'error');
    });
});

// Contact Administrator Function
function showContactInfo() {
    const contactInfo = document.getElementById('contactInfo');
    if (contactInfo.style.display === 'none' || contactInfo.style.display === '') {
        contactInfo.style.display = 'block';
    } else {
        contactInfo.style.display = 'none';
    }
}

// Authentication
document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const userType = document.getElementById('userType').value;
    
    fetch('/api/login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            username: username,
            password: password,
            userType: userType
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            currentUser = data.user;
            showMessage('Login successful!', 'success');
            
            if (userType === 'admin') {
                showPage('dashboardPage');
            } else if (userType === 'student') {
                // Update basic info first
                document.querySelectorAll('#studentWelcome, #studentWelcomeRegister, #studentWelcomeAttendance, #studentWelcomeRoom').forEach(el => {
                    el.textContent = `Welcome, ${data.user.student_data.name}`;
                });
                
                document.querySelectorAll('.user-info img').forEach(img => {
                    img.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(data.user.student_data.name)}&background=random`;
                });

                // Check if profile needs completion
                if (!data.user.profile_complete) {
                    showMessage('Please complete your profile registration to continue', 'info');
                    showPage('studentRegistrationPage');
                    
                    // Pre-fill the registration form with available data
                    document.getElementById('studentRegId').value = data.user.username;
                    document.getElementById('studentRegName').value = data.user.student_data.name;
                    document.getElementById('studentRegPhone').value = data.user.student_data.phone;
                    document.getElementById('studentRegEmail').value = data.user.student_data.email;
                } else {
                    showPage('studentDashboardPage');
                }
            }
        } else {
            showMessage(data.message, 'error');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        showMessage('Login failed', 'error');
    });
});

function logout() {
    currentUser = null;
    stopDashboardAutoRefresh();
    showPage('loginPage');
    document.getElementById('loginForm').reset();
    showMessage('Logged out successfully', 'success');
}

// Message Display
function showMessage(message, type) {
    const messageDiv = document.getElementById('message');
    messageDiv.textContent = message;
    messageDiv.className = `message ${type}`;
    messageDiv.style.display = 'block';
    
    setTimeout(() => {
        messageDiv.style.display = 'none';
    }, 5000);
}

// Auto-refresh student dashboard
function startDashboardAutoRefresh() {
    // Clear any existing interval
    if (dashboardRefreshInterval) {
        clearInterval(dashboardRefreshInterval);
    }
    
    // Refresh every 30 seconds
    dashboardRefreshInterval = setInterval(() => {
        if (currentUser && currentUser.role === 'student') {
            loadStudentDashboard();
            loadStudentRegistrationStatus();
        }
    }, 30000); // 30 seconds
}

function stopDashboardAutoRefresh() {
    if (dashboardRefreshInterval) {
        clearInterval(dashboardRefreshInterval);
        dashboardRefreshInterval = null;
    }
}

// Page Navigation
function showPage(pageId) {
    // Stop any existing auto-refresh
    stopDashboardAutoRefresh();
    
    // Hide all pages
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active-page');
    });
    
    // Show selected page
    document.getElementById(pageId).classList.add('active-page');
    
    // Update active menu item
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    
    // Load page-specific data
    switch(pageId) {
        case 'dashboardPage':
            loadDashboardStats();
            break;
        case 'registrationPage':
            loadStudents();
            loadAvailableRooms();
            break;
        case 'attendancePage':
            loadAttendance();
            break;
        case 'roomsPage':
            loadRooms();
            break;
        case 'studentDashboardPage':
            loadStudentDashboard();
            loadStudentRegistrationStatus();
            startDashboardAutoRefresh(); // Start auto-refresh
            break;
        case 'studentAttendancePage':
            loadStudentAttendanceHistory();
            setCurrentDate();
            break;
        case 'studentRoomPage':
            loadStudentRoomDetails();
            break;
        case 'studentRegistrationPage':
            loadStudentRegistrationStatus();
            break;
    }
}

// Dashboard Functions
function loadDashboardStats() {
    fetch('/api/dashboard/stats')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                document.getElementById('totalStudents').textContent = data.stats.total_students;
                document.getElementById('totalRooms').textContent = data.stats.total_rooms;
                document.getElementById('occupancyRate').textContent = data.stats.occupancy_rate + '%';
                document.getElementById('vacantRooms').textContent = data.stats.vacant_rooms;
            } else {
                console.error('Failed to load dashboard stats:', data.message);
            }
        })
        .catch(error => {
            console.error('Error loading dashboard stats:', error);
            // Set default values if API fails
            document.getElementById('totalStudents').textContent = '0';
            document.getElementById('totalRooms').textContent = '20';
            document.getElementById('occupancyRate').textContent = '0%';
            document.getElementById('vacantRooms').textContent = '20';
        });
}

// Student Registration Functions (Admin)
function loadStudents() {
    fetch('/api/students')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                students = data.students;
                updateStudentsTable();
            } else {
                showMessage('Failed to load students: ' + data.message, 'error');
            }
        })
        .catch(error => {
            console.error('Error loading students:', error);
            showMessage('Failed to load students', 'error');
        });
}

function loadAvailableRooms() {
    fetch('/api/rooms/available')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const roomSelect = document.getElementById('roomNumber');
                roomSelect.innerHTML = '<option value="">Select Room</option>';
                
                data.rooms.forEach(room => {
                    const option = document.createElement('option');
                    option.value = room.room_number;
                    option.textContent = `Room ${room.room_number} (${room.available_beds} beds available)`;
                    roomSelect.appendChild(option);
                });
            } else {
                console.error('Failed to load available rooms:', data.message);
            }
        })
        .catch(error => {
            console.error('Error loading rooms:', error);
        });
}

document.getElementById('registrationForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const formData = {
        student_id: document.getElementById('studentId').value,
        name: document.getElementById('studentName').value,
        date_of_birth: document.getElementById('dateOfBirth').value,
        gender: document.getElementById('gender').value,
        phone: document.getElementById('phone').value,
        email: document.getElementById('email').value,
        college: document.getElementById('collegeName').value,
        course: document.getElementById('course').value,
        year: document.getElementById('year').value,
        roll_no: document.getElementById('rollNo').value,
        department: document.getElementById('department').value,
        semester: document.getElementById('semester').value,
        address: document.getElementById('address').value,
        city: document.getElementById('city').value,
        state: document.getElementById('state').value,
        pincode: document.getElementById('pincode').value,
        country: document.getElementById('country').value,
        emergency_contact: document.getElementById('emergencyContact').value,
        emergency_relation: document.getElementById('emergencyRelation').value,
        emergency_phone: document.getElementById('emergencyPhone').value,
        emergency_email: document.getElementById('emergencyEmail').value,
        blood_group: document.getElementById('bloodGroup').value,
        medical_conditions: document.getElementById('medicalConditions').value,
        special_requirements: document.getElementById('specialRequirements').value
    };
    
    fetch('/api/register', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showMessage(data.message, 'success');
            resetForm();
            loadStudents();
        } else {
            showMessage(data.message, 'error');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        showMessage('Registration failed', 'error');
    });
});

function resetForm() {
    document.getElementById('registrationForm').reset();
    document.getElementById('editIndex').value = '-1';
    document.getElementById('submitBtn').textContent = 'Register Student';
}

function updateStudentsTable() {
    const tbody = document.getElementById('studentsTable');
    tbody.innerHTML = '';
    
    students.forEach((student, index) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${student.student_id}</td>
            <td>${student.name}</td>
            <td>${student.college}</td>
            <td>${student.course}</td>
            <td>${student.year} Year</td>
            <td>${student.room_number || 'Not Assigned'}</td>
            <td>
                <button class="btn btn-sm btn-primary" onclick="editStudent(${index})">Edit</button>
                <button class="btn btn-sm btn-danger" onclick="deleteStudent(${student.id})">Delete</button>
                ${student.status === 'pending' ? `
                    <button class="btn btn-sm btn-success" onclick="approveStudent(${student.id})">Approve</button>
                    <button class="btn btn-sm btn-warning" onclick="rejectStudent(${student.id})">Reject</button>
                ` : ''}
                ${student.status === 'basic' ? `
                    <span class="status-badge basic">Basic Account</span>
                ` : ''}
            </td>
        `;
        tbody.appendChild(row);
    });
}

function editStudent(index) {
    const student = students[index];
    
    // Populate form with student data
    document.getElementById('studentId').value = student.student_id;
    document.getElementById('studentName').value = student.name;
    document.getElementById('dateOfBirth').value = student.date_of_birth;
    document.getElementById('gender').value = student.gender;
    document.getElementById('phone').value = student.phone;
    document.getElementById('email').value = student.email;
    document.getElementById('collegeName').value = student.college;
    document.getElementById('course').value = student.course;
    document.getElementById('year').value = student.year;
    document.getElementById('rollNo').value = student.roll_no;
    document.getElementById('department').value = student.department;
    document.getElementById('semester').value = student.semester;
    document.getElementById('address').value = student.address;
    document.getElementById('city').value = student.city;
    document.getElementById('state').value = student.state;
    document.getElementById('pincode').value = student.pincode;
    document.getElementById('country').value = student.country;
    document.getElementById('emergencyContact').value = student.emergency_contact;
    document.getElementById('emergencyRelation').value = student.emergency_relation;
    document.getElementById('emergencyPhone').value = student.emergency_phone;
    document.getElementById('emergencyEmail').value = student.emergency_email || '';
    document.getElementById('bloodGroup').value = student.blood_group || '';
    document.getElementById('medicalConditions').value = student.medical_conditions || '';
    document.getElementById('specialRequirements').value = student.special_requirements || '';
    
    document.getElementById('editIndex').value = index;
    document.getElementById('submitBtn').textContent = 'Update Student';
}

function deleteStudent(studentId) {
    if (confirm('Are you sure you want to delete this student?')) {
        // Implementation for delete would go here
        showMessage('Delete functionality to be implemented', 'info');
    }
}

function approveStudent(studentId) {
    const roomNumber = prompt('Enter room number for this student:');
    if (roomNumber) {
        fetch(`/api/students/${studentId}/approve`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                room_number: roomNumber
            })
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showMessage(data.message, 'success');
                loadStudents();
                loadDashboardStats();
                
                // Show notification that student should refresh their page
                console.log('Student approved - they should refresh their dashboard to see the update');
            } else {
                showMessage(data.message, 'error');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            showMessage('Approval failed: ' + error.message, 'error');
        });
    }
}

function rejectStudent(studentId) {
    if (confirm('Are you sure you want to reject this student?')) {
        fetch(`/api/students/${studentId}/reject`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showMessage(data.message, 'success');
                loadStudents();
            } else {
                showMessage(data.message, 'error');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            showMessage('Rejection failed', 'error');
        });
    }
}

// Attendance Management Functions
function loadAttendance() {
    const dateInput = document.getElementById('attendanceDate');
    const date = dateInput.value || new Date().toISOString().split('T')[0];
    
    fetch(`/api/attendance?date=${date}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                updateAttendanceTable(data.attendance, date);
            }
        })
        .catch(error => {
            console.error('Error loading attendance:', error);
        });
}

function updateAttendanceTable(attendance, selectedDate) {
    const tbody = document.getElementById('attendanceTable');
    tbody.innerHTML = '';
    
    if (attendance.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="9" style="text-align: center; padding: 2rem;">
                No attendance records found for selected date.
            </td>
        `;
        tbody.appendChild(row);
        return;
    }
    
    attendance.forEach(record => {
        const row = document.createElement('tr');
        
        // Format the time properly
        let displayTime = 'N/A';
        if (record.timestamp) {
            const date = new Date(record.timestamp);
            displayTime = date.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            });
        } else if (record.formatted_time && record.formatted_time !== 'N/A') {
            displayTime = record.formatted_time;
        }
        
        // Use the actual attendance date from the record
        const attendanceDate = record.attendance_date || selectedDate;
        const displayDate = new Date(attendanceDate).toLocaleDateString('en-IN', {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
        
        row.innerHTML = `
            <td>${record.student_id}</td>
            <td>${record.name}</td>
            <td>${record.room_number}</td>
            <td><strong>${displayDate}</strong></td>
            <td><span class="status-badge ${record.status}">${record.status}</span></td>
            <td>${record.location_verified ? '✅ Yes' : '❌ No'}</td>
            <td>${record.distance}</td>
            <td><small>${displayTime}</small></td>
            <td>
                <div class="action-btns">
                    <button class="btn btn-sm btn-success" onclick="markAttendance('${record.student_id}', 'present')">Present</button>
                    <button class="btn btn-sm btn-danger" onclick="markAttendance('${record.student_id}', 'absent')">Absent</button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function markAttendance(studentId, status) {
    if (status === 'present') {
        if (!navigator.geolocation) {
            showMessage('Geolocation is not supported by this browser.', 'error');
            return;
        }
        
        navigator.geolocation.getCurrentPosition(
            function(position) {
                const locationData = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                };
                
                submitAttendance(studentId, status, locationData);
            },
            function(error) {
                showMessage('Failed to get location. Attendance marked as absent.', 'error');
                submitAttendance(studentId, 'absent', {});
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    } else {
        submitAttendance(studentId, status, {});
    }
}

function submitAttendance(studentId, status, locationData) {
    fetch('/api/attendance/mark', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            student_id: studentId,
            status: status,
            location_data: locationData
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            if (data.location_verified) {
                const currentTime = new Date().toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false
                });
                showMessage(`✅ Attendance marked as present at ${currentTime}! You are at SSWCOE campus.`, 'success');
            } else {
                showMessage(`❌ Attendance marked as absent. You must be at SSWCOE campus to mark present.`, 'error');
            }
            loadAttendance();
        } else {
            showMessage(data.message, 'error');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        showMessage('Failed to mark attendance', 'error');
    });
}

// Room Management Functions
function loadRooms() {
    fetch('/api/rooms')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                rooms = data.rooms;
                updateRoomGrid();
            }
        })
        .catch(error => {
            console.error('Error loading rooms:', error);
        });
}

function updateRoomGrid() {
    const roomGrid = document.getElementById('roomGrid');
    roomGrid.innerHTML = '';
    
    rooms.forEach(room => {
        const roomCard = document.createElement('div');
        roomCard.className = `room-card ${room.status}`;
        roomCard.onclick = () => showRoomDetails(room);
        
        roomCard.innerHTML = `
            <div class="room-header">
                <h3>Room ${room.room_number}</h3>
                <span class="room-status">${room.status}</span>
            </div>
            <div class="room-info">
                <p>Capacity: ${room.capacity} students</p>
                <p>Occupancy: ${room.current_occupancy}/${room.capacity}</p>
                <p>Available: ${room.available_beds} beds</p>
            </div>
        `;
        roomGrid.appendChild(roomCard);
    });
}

function showRoomDetails(room) {
    document.getElementById('modalRoomTitle').textContent = `Room ${room.room_number} Details`;
    
    const modalBody = document.getElementById('modalRoomDetails');
    modalBody.innerHTML = `
        <div class="room-details">
            <p><strong>Room Number:</strong> ${room.room_number}</p>
            <p><strong>Status:</strong> <span class="status-badge ${room.status}">${room.status}</span></p>
            <p><strong>Capacity:</strong> ${room.capacity} students</p>
            <p><strong>Current Occupancy:</strong> ${room.current_occupancy} students</p>
            <p><strong>Available Beds:</strong> ${room.available_beds}</p>
        </div>
    `;
    
    document.getElementById('roomDetailsModal').style.display = 'block';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// Student Dashboard Functions
function getCurrentStudentId() {
    return currentUser?.student_data?.student_id;
}

function loadStudentDashboard() {
    const studentId = getCurrentStudentId();
    if (!studentId) return;

    fetch(`/api/student/dashboard/${studentId}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const dashboard = data.dashboard;
                
                // Update student profile
                document.getElementById('studentDashboardName').textContent = dashboard.student.name;
                document.getElementById('studentDashboardId').textContent = dashboard.student.student_id;
                document.getElementById('studentDashboardRoom').textContent = dashboard.student.room_number || 'Not Assigned';
                document.getElementById('studentDashboardCourse').textContent = dashboard.student.course;
                document.getElementById('studentDashboardCollege').textContent = dashboard.student.college;
                
                // Update avatar
                const avatar = document.getElementById('studentAvatar');
                if (avatar) {
                    avatar.textContent = dashboard.student.name.charAt(0).toUpperCase();
                    avatar.style.backgroundColor = getRandomColor();
                }
                
                // Update attendance stats
                document.getElementById('studentTotalAttendance').textContent = dashboard.attendance_stats.total_attendance + '%';
                document.getElementById('studentPresentDays').textContent = dashboard.attendance_stats.present_days;
                document.getElementById('studentAbsentDays').textContent = dashboard.attendance_stats.absent_days;
                document.getElementById('studentRoomMates').textContent = dashboard.room_mates_count;

                // Show status message if student is still pending
                if (dashboard.student.status === 'pending') {
                    showMessage('Your registration is pending approval. You cannot mark attendance until approved.', 'warning');
                } else if (dashboard.student.status === 'approved') {
                    showMessage('Your account has been approved! You can now mark attendance.', 'success');
                }
            }
        })
        .catch(error => {
            console.error('Error loading student dashboard:', error);
        });
}

// Student Attendance Functions
function markStudentAttendance() {
    if (!navigator.geolocation) {
        showMessage('Geolocation is not supported by this browser.', 'error');
        return;
    }

    showMessage('Verifying your location at SSWCOE campus...', 'info');
    
    navigator.geolocation.getCurrentPosition(
        function(position) {
            const studentId = getCurrentStudentId();
            if (!studentId) {
                showMessage('Student ID not found. Please login again.', 'error');
                return;
            }

            const locationData = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };

            // Mark attendance via API
            fetch('/api/attendance/mark', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    student_id: studentId,
                    status: 'present',
                    location_data: locationData
                })
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    if (data.location_verified) {
                        const currentTime = new Date().toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                            hour12: false
                        });
                        showMessage(`✅ Attendance marked as present at ${currentTime}! You are at SSWCOE campus.`, 'success');
                    } else {
                        showMessage(`❌ Attendance marked as absent. You must be at SSWCOE campus to mark present.`, 'error');
                    }
                    loadStudentAttendanceHistory();
                    loadStudentDashboard();
                } else {
                    showMessage(data.message, 'error');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                showMessage('Failed to mark attendance', 'error');
            });
        },
        function(error) {
            let errorMessage = 'Failed to get your location: ';
            switch(error.code) {
                case error.PERMISSION_DENIED:
                    errorMessage += 'Location access denied. Please enable location services.';
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMessage += 'Location information unavailable.';
                    break;
                case error.TIMEOUT:
                    errorMessage += 'Location request timed out.';
                    break;
                default:
                    errorMessage += 'Unknown error occurred.';
                    break;
            }
            showMessage(errorMessage, 'error');
        },
        {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        }
    );
}

function markStudentAbsent() {
    const studentId = getCurrentStudentId();
    if (!studentId) {
        showMessage('Student ID not found. Please login again.', 'error');
        return;
    }

    fetch('/api/attendance/mark', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            student_id: studentId,
            status: 'absent',
            location_data: {}
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            const currentTime = new Date().toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            });
            showMessage(`Attendance marked as absent at ${currentTime}`, 'info');
            loadStudentAttendanceHistory();
            loadStudentDashboard();
        } else {
            showMessage(data.message, 'error');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        showMessage('Failed to mark attendance', 'error');
    });
}

// Load student attendance history
function loadStudentAttendanceHistory() {
    const studentId = getCurrentStudentId();
    if (!studentId) return;

    fetch(`/api/attendance/student/${studentId}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const tbody = document.getElementById('studentAttendanceHistory');
                if (tbody) {
                    tbody.innerHTML = '';
                    data.attendance.forEach(record => {
                        const row = document.createElement('tr');
                        
                        // Format the time properly
                        let displayTime = 'N/A';
                        if (record.timestamp) {
                            const date = new Date(record.timestamp);
                            displayTime = date.toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                                hour12: false
                            });
                        } else if (record.formatted_time && record.formatted_time !== 'N/A') {
                            displayTime = record.formatted_time;
                        }
                        
                        row.innerHTML = `
                            <td>${new Date(record.date).toLocaleDateString()}</td>
                            <td><span class="status-badge ${record.status}">${record.status}</span></td>
                            <td>${record.location_verified ? '✅ Yes' : '❌ No'}</td>
                            <td>${record.distance}</td>
                            <td>${displayTime}</td>
                        `;
                        tbody.appendChild(row);
                    });
                }
            }
        })
        .catch(error => {
            console.error('Error loading attendance history:', error);
        });
}

function setCurrentDate() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('studentAttendanceDate').value = today;
}

// Student Room Functions
function loadStudentRoomDetails() {
    const studentId = getCurrentStudentId();
    if (!studentId) return;

    fetch(`/api/student/dashboard/${studentId}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const student = data.dashboard.student;
                const roomMates = data.dashboard.room_mates;
                
                // Update room information
                document.getElementById('studentRoomNumber').textContent = student.room_number || 'Not Assigned';
                document.getElementById('studentRoomStatus').textContent = student.room_number ? 'Occupied' : 'Not Assigned';
                document.getElementById('studentRoomCapacity').textContent = '4';
                document.getElementById('studentRoomCapacity2').textContent = '4';
                document.getElementById('studentRoomOccupancy').textContent = roomMates.length + 1;
                
                // Update room mates table
                const tbody = document.getElementById('studentRoomMates');
                tbody.innerHTML = '';
                
                roomMates.forEach(mate => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${mate.name}</td>
                        <td>${mate.student_id}</td>
                        <td>${mate.course}</td>
                        <td>${mate.year} Year</td>
                    `;
                    tbody.appendChild(row);
                });
            }
        })
        .catch(error => {
            console.error('Error loading room details:', error);
        });
}

// Student Registration Functions
function loadStudentRegistrationStatus() {
    const studentId = getCurrentStudentId();
    if (!studentId) return;

    fetch(`/api/student/dashboard/${studentId}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const student = data.dashboard.student;
                const tbody = document.getElementById('studentRegistrationStatus');
                tbody.innerHTML = '';
                
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${student.student_id}</td>
                    <td>${student.name}</td>
                    <td>${student.college}</td>
                    <td>${student.course}</td>
                    <td>${student.year} Year</td>
                    <td><span class="status-badge ${student.status}">${student.status}</span></td>
                    <td>${new Date(student.registration_date).toLocaleDateString()}</td>
                `;
                tbody.appendChild(row);

                // Show status-specific guidance
                if (student.status === 'pending') {
                    showMessage('Your registration is under review. Please wait for admin approval.', 'info');
                } else if (student.status === 'approved') {
                    showMessage('Your registration has been approved! You can now mark attendance.', 'success');
                } else if (student.status === 'rejected') {
                    showMessage('Your registration was rejected. Please contact admin for details.', 'error');
                }
            }
        })
        .catch(error => {
            console.error('Error loading registration status:', error);
        });
}

document.getElementById('studentRegistrationForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const formData = {
        student_id: document.getElementById('studentRegId').value,
        name: document.getElementById('studentRegName').value,
        date_of_birth: document.getElementById('studentRegDob').value,
        gender: document.getElementById('studentRegGender').value,
        phone: document.getElementById('studentRegPhone').value,
        email: document.getElementById('studentRegEmail').value,
        college: document.getElementById('studentRegCollege').value,
        course: document.getElementById('studentRegCourse').value,
        year: document.getElementById('studentRegYear').value,
        roll_no: document.getElementById('studentRegRollNo').value,
        department: document.getElementById('studentRegDepartment').value,
        semester: document.getElementById('studentRegSemester').value,
        address: document.getElementById('studentRegAddress').value,
        city: document.getElementById('studentRegCity').value,
        state: document.getElementById('studentRegState').value,
        pincode: document.getElementById('studentRegPincode').value,
        country: document.getElementById('studentRegCountry').value,
        emergency_contact: document.getElementById('studentRegEmergencyContact').value,
        emergency_relation: document.getElementById('studentRegEmergencyRelation').value,
        emergency_phone: document.getElementById('studentRegEmergencyPhone').value,
        emergency_email: document.getElementById('studentRegEmergencyEmail').value,
        blood_group: document.getElementById('studentRegBloodGroup').value,
        medical_conditions: document.getElementById('studentRegMedicalConditions').value,
        special_requirements: document.getElementById('studentRegSpecialRequirements').value
    };
    
    fetch('/api/register', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showMessage(data.message, 'success');
            resetStudentRegistrationForm();
            loadStudentRegistrationStatus();
            loadStudentDashboard();
            // Redirect to dashboard after successful registration
            showPage('studentDashboardPage');
        } else {
            showMessage(data.message, 'error');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        showMessage('Registration failed', 'error');
    });
});

function resetStudentRegistrationForm() {
    document.getElementById('studentRegistrationForm').reset();
}

// Utility Functions
function getRandomColor() {
    const colors = ['#1a2a6c', '#b21f1f', '#fdbb2d', '#1a936f', '#114b5f', '#662e9b'];
    return colors[Math.floor(Math.random() * colors.length)];
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modals = document.getElementsByClassName('modal');
    for (let modal of modals) {
        if (event.target == modal) {
            modal.style.display = 'none';
        }
    }
}

// Initialize date fields
document.addEventListener('DOMContentLoaded', function() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('attendanceDate').value = today;
    document.getElementById('studentAttendanceDate').value = today;
    document.getElementById('joiningDate').value = today;
});