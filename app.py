from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from datetime import datetime, date
from database import db, User, Student, Room, Attendance, init_db
import math

app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///hostel_management.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = 'your-secret-key-here'

# Initialize extensions
db.init_app(app)
CORS(app)

# Target location coordinates (Shree Siddheshwar Women's College of Engineering, Solapur)
TARGET_LOCATION = {
    'latitude': 17.7054,
    'longitude': 75.8856
}
ALLOWED_DISTANCE = 5000  # Increased to 5000 meters range

@app.route('/')
def index():
    return render_template('index.html')

# Create New Student Account
@app.route('/api/create-account', methods=['POST'])
def create_account():
    try:
        data = request.get_json()
        
        # Check if username already exists
        if User.query.filter_by(username=data['student_id']).first():
            return jsonify({
                'success': False,
                'message': 'Student ID already exists'
            }), 400
        
        # Check if email already exists
        if Student.query.filter_by(email=data['email']).first():
            return jsonify({
                'success': False,
                'message': 'Email already exists'
            }), 400
        
        # Create user account
        user = User(username=data['student_id'], role='student')
        user.set_password(data['password'])
        db.session.add(user)
        db.session.commit()  # Commit user first to ensure ID is generated
        
        # Create basic student record with all required fields
        student = Student(
            student_id=data['student_id'],
            name=data['full_name'],
            date_of_birth=date(2000, 1, 1),  # Default date
            gender='other',  # Default gender
            phone='0000000000',  # Default phone
            email=data['email'],
            college='SSWCOE',
            course='Computer Science',
            year=1,
            roll_no=data['student_id'],
            department='Computer Science',
            semester=1,
            address='Not Provided',
            city='Solapur',
            state='Maharashtra',
            pincode='413001',
            country='India',
            emergency_contact='Not Provided',
            emergency_relation='Not Provided',
            emergency_phone='0000000000',
            status='basic',
            user_id=user.id
        )
        
        db.session.add(student)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Account created successfully! You can now login.'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': f'Account creation failed: {str(e)}'
        }), 500

# Authentication Routes
@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    user_type = data.get('userType')
    
    user = User.query.filter_by(username=username).first()
    
    if user and user.check_password(password):
        if user_type == 'admin' and user.role == 'admin':
            return jsonify({
                'success': True,
                'message': 'Admin login successful',
                'user': {
                    'username': user.username,
                    'role': user.role
                }
            })
        elif user_type == 'student' and user.role == 'student':
            student = Student.query.filter_by(user_id=user.id).first()
            if student:
                # Check if profile is complete (has more than just basic info)
                profile_complete = student.address != 'Not Provided' and student.status != 'basic'
                
                return jsonify({
                    'success': True,
                    'message': 'Student login successful',
                    'user': {
                        'username': user.username,
                        'role': user.role,
                        'student_data': student.to_dict(),
                        'profile_complete': profile_complete
                    }
                })
            else:
                return jsonify({
                    'success': False,
                    'message': 'Student profile not found'
                }), 404
        
    return jsonify({
        'success': False,
        'message': 'Invalid credentials'
    }), 401

@app.route('/api/register', methods=['POST'])
def register_student():
    try:
        data = request.get_json()
        
        # Check if student exists and update their profile
        student = Student.query.filter_by(student_id=data['student_id']).first()
        if not student:
            return jsonify({
                'success': False,
                'message': 'Student account not found. Please create an account first.'
            }), 404
        
        # Update student record with complete information
        student.name = data['name']
        if data.get('date_of_birth'):
            student.date_of_birth = datetime.strptime(data['date_of_birth'], '%Y-%m-%d').date()
        student.gender = data['gender']
        student.phone = data['phone']
        student.email = data['email']
        student.college = data['college']
        student.course = data['course']
        student.year = int(data['year'])
        student.roll_no = data['roll_no']
        student.department = data['department']
        student.semester = int(data['semester'])
        student.address = data['address']
        student.city = data['city']
        student.state = data['state']
        student.pincode = data['pincode']
        student.country = data.get('country', 'India')
        student.emergency_contact = data['emergency_contact']
        student.emergency_relation = data['emergency_relation']
        student.emergency_phone = data['emergency_phone']
        student.emergency_email = data.get('emergency_email')
        student.blood_group = data.get('blood_group')
        student.medical_conditions = data.get('medical_conditions')
        student.special_requirements = data.get('special_requirements')
        student.status = 'pending'  # Set to pending for admin approval after complete registration
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Profile updated successfully. Waiting for admin approval.'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': f'Profile update failed: {str(e)}'
        }), 500

# Student Routes
@app.route('/api/students', methods=['GET'])
def get_students():
    students = Student.query.all()
    return jsonify({
        'success': True,
        'students': [student.to_dict() for student in students]
    })

@app.route('/api/students/pending', methods=['GET'])
def get_pending_students():
    pending_students = Student.query.filter_by(status='pending').all()
    return jsonify({
        'success': True,
        'students': [student.to_dict() for student in pending_students]
    })

@app.route('/api/students/<int:student_id>', methods=['GET'])
def get_student(student_id):
    student = Student.query.get_or_404(student_id)
    return jsonify({
        'success': True,
        'student': student.to_dict()
    })

@app.route('/api/students/<int:student_id>/approve', methods=['POST'])
def approve_student(student_id):
    try:
        data = request.get_json()
        student = Student.query.get_or_404(student_id)
        
        room_number = data.get('room_number')
        if room_number:
            room = Room.query.filter_by(room_number=room_number).first()
            if not room:
                return jsonify({
                    'success': False,
                    'message': 'Room not found'
                }), 404
            
            if len(room.students) >= room.capacity:
                return jsonify({
                    'success': False,
                    'message': 'Room is already full'
                }), 400
            
            student.room_id = room.id
            student.status = 'approved'
            
            # Update room status
            if len(room.students) + 1 >= room.capacity:
                room.status = 'full'
            else:
                room.status = 'partial'
        else:
            student.status = 'approved'
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Student approved successfully'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': f'Approval failed: {str(e)}'
        }), 500

@app.route('/api/students/<int:student_id>/reject', methods=['POST'])
def reject_student(student_id):
    try:
        student = Student.query.get_or_404(student_id)
        student.status = 'rejected'
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Student rejected successfully'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': f'Rejection failed: {str(e)}'
        }), 500

# Room Routes
@app.route('/api/rooms', methods=['GET'])
def get_rooms():
    rooms = Room.query.all()
    return jsonify({
        'success': True,
        'rooms': [room.to_dict() for room in rooms]
    })

@app.route('/api/rooms/available', methods=['GET'])
def get_available_rooms():
    available_rooms = Room.query.filter(Room.status.in_(['available', 'partial'])).all()
    return jsonify({
        'success': True,
        'rooms': [room.to_dict() for room in available_rooms]
    })

# Dashboard Stats Route
@app.route('/api/dashboard/stats', methods=['GET'])
def get_dashboard_stats():
    try:
        total_students = Student.query.filter(Student.status.in_(['approved', 'basic'])).count()
        total_rooms = Room.query.count()
        
        # Calculate occupancy
        total_capacity = sum(room.capacity for room in Room.query.all())
        total_occupied = Student.query.filter(Student.room_id.isnot(None)).count()
        occupancy_rate = (total_occupied / total_capacity * 100) if total_capacity > 0 else 0
        
        # Calculate vacant rooms
        vacant_rooms = Room.query.filter(Room.status.in_(['available', 'partial'])).count()
        
        return jsonify({
            'success': True,
            'stats': {
                'total_students': total_students,
                'total_rooms': total_rooms,
                'occupancy_rate': round(occupancy_rate, 1),
                'vacant_rooms': vacant_rooms
            }
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Error loading dashboard stats: {str(e)}'
        }), 500

# Attendance Routes
@app.route('/api/attendance', methods=['GET'])
def get_attendance():
    date_str = request.args.get('date')
    if date_str:
        attendance_date = datetime.strptime(date_str, '%Y-%m-%d').date()
    else:
        attendance_date = date.today()
    
    attendance_records = Attendance.query.filter_by(date=attendance_date).all()
    # Include both basic and approved students
    students = Student.query.filter(Student.status.in_(['basic', 'approved'])).all()
    
    attendance_data = []
    for student in students:
        record = next((r for r in attendance_records if r.student_id == student.id), None)
        if record:
            attendance_data.append({
                'student_id': student.student_id,
                'name': student.name,
                'room_number': student.room.room_number if student.room else 'N/A',
                'status': record.status,
                'location_verified': record.location_verified,
                'distance': record.distance,
                'timestamp': record.timestamp.isoformat() if record.timestamp else None,
                'formatted_time': record.timestamp.strftime('%H:%M:%S') if record.timestamp else 'N/A',
                'attendance_date': record.date.isoformat() if record.date else None
            })
        else:
            attendance_data.append({
                'student_id': student.student_id,
                'name': student.name,
                'room_number': student.room.room_number if student.room else 'N/A',
                'status': 'absent',
                'location_verified': False,
                'distance': 'N/A',
                'timestamp': None,
                'formatted_time': 'N/A',
                'attendance_date': attendance_date.isoformat()
            })
    
    return jsonify({
        'success': True,
        'attendance': attendance_data,
        'date': attendance_date.isoformat()
    })

@app.route('/api/attendance/mark', methods=['POST'])
def mark_attendance():
    try:
        data = request.get_json()
        student_id = data.get('student_id')
        status = data.get('status')
        location_data = data.get('location_data', {})
        
        student = Student.query.filter_by(student_id=student_id).first()
        if not student:
            return jsonify({
                'success': False,
                'message': 'Student not found'
            }), 404
        
        # Allow both 'basic' and 'approved' status students to mark attendance
        if student.status not in ['basic', 'approved']:
            return jsonify({
                'success': False,
                'message': f'Cannot mark attendance. Your account status is: {student.status}. Please wait for admin approval.'
            }), 400
        
        # Verify location for present status
        location_verified = False
        distance = 'N/A'
        
        if status == 'present' and location_data:
            user_lat = location_data.get('latitude')
            user_lng = location_data.get('longitude')
            
            if user_lat and user_lng:
                distance = calculate_distance(
                    user_lat, user_lng,
                    TARGET_LOCATION['latitude'], TARGET_LOCATION['longitude']
                )
                location_verified = distance <= ALLOWED_DISTANCE
                
                # If location not verified, return detailed message
                if not location_verified:
                    return jsonify({
                        'success': True,
                        'message': f'Location not verified. You are {distance:.0f}m away from SSWCOE. Must be within {ALLOWED_DISTANCE}m.',
                        'location_verified': location_verified,
                        'distance': f"{distance:.0f}m",
                        'status': 'absent'
                    })
        
        # Create or update attendance record with current timestamp
        today = date.today()
        existing_record = Attendance.query.filter_by(
            student_id=student.id, date=today
        ).first()
        
        current_time = datetime.now()
        
        if existing_record:
            existing_record.status = status
            existing_record.location_verified = location_verified
            existing_record.distance = f"{distance:.0f}m" if distance != 'N/A' else 'N/A'
            existing_record.timestamp = current_time  # Update timestamp when updating attendance
        else:
            attendance = Attendance(
                student_id=student.id,
                date=today,
                status=status,
                location_verified=location_verified,
                distance=f"{distance:.0f}m" if distance != 'N/A' else 'N/A',
                timestamp=current_time  # Set current timestamp for new attendance
            )
            db.session.add(attendance)
        
        db.session.commit()
        
        # Format the time for response
        formatted_time = current_time.strftime('%H:%M:%S')
        formatted_datetime = current_time.strftime('%Y-%m-%d %H:%M:%S')
        
        return jsonify({
            'success': True,
            'message': f'Attendance marked as {status} at {formatted_time}',
            'location_verified': location_verified,
            'distance': f"{distance:.0f}m" if distance != 'N/A' else 'N/A',
            'timestamp': current_time.isoformat(),
            'formatted_time': formatted_time,
            'formatted_datetime': formatted_datetime
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': f'Attendance marking failed: {str(e)}'
        }), 500

@app.route('/api/attendance/student/<student_id>', methods=['GET'])
def get_student_attendance(student_id):
    student = Student.query.filter_by(student_id=student_id).first()
    if not student:
        return jsonify({
            'success': False,
            'message': 'Student not found'
        }), 404
    
    attendance_records = Attendance.query.filter_by(student_id=student.id).order_by(Attendance.date.desc()).all()
    
    return jsonify({
        'success': True,
        'attendance': [record.to_dict() for record in attendance_records]
    })

# Student Dashboard - FIXED: Allow basic accounts to see dashboard
@app.route('/api/student/dashboard/<student_id>', methods=['GET'])
def get_student_dashboard(student_id):
    student = Student.query.filter_by(student_id=student_id).first()
    if not student:
        return jsonify({
            'success': False,
            'message': 'Student not found'
        }), 404
    
    # Calculate attendance stats - include all students (basic and approved)
    attendance_records = Attendance.query.filter_by(student_id=student.id).all()
    total_days = len(attendance_records)
    present_days = len([r for r in attendance_records if r.status == 'present'])
    attendance_percentage = (present_days / total_days * 100) if total_days > 0 else 0
    
    # Get room mates (only for approved students with rooms)
    room_mates = []
    if student.room and student.status == 'approved':
        room_mates = Student.query.filter(
            Student.room_id == student.room_id,
            Student.id != student.id
        ).all()
    
    return jsonify({
        'success': True,
        'dashboard': {
            'student': student.to_dict(),
            'attendance_stats': {
                'total_attendance': round(attendance_percentage, 1),
                'present_days': present_days,
                'absent_days': total_days - present_days,
                'total_days': total_days
            },
            'room_mates': [mate.to_dict() for mate in room_mates],
            'room_mates_count': len(room_mates)
        }
    })

# Helper function to calculate distance
def calculate_distance(lat1, lon1, lat2, lon2):
    R = 6371000  # Earth radius in meters
    dLat = math.radians(lat2 - lat1)
    dLon = math.radians(lon2 - lon1)
    a = (math.sin(dLat/2) * math.sin(dLat/2) +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(dLon/2) * math.sin(dLon/2))
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return R * c

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
        init_db()
    app.run(debug=True, port=5000)