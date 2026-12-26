from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, date

db = SQLAlchemy()

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(20), nullable=False, default='student')  # 'admin' or 'student'
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

class Student(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    date_of_birth = db.Column(db.Date, nullable=False)
    gender = db.Column(db.String(20), nullable=False)
    phone = db.Column(db.String(15), nullable=False)
    email = db.Column(db.String(100), unique=True, nullable=False)
    college = db.Column(db.String(100), nullable=False)
    course = db.Column(db.String(100), nullable=False)
    year = db.Column(db.Integer, nullable=False)
    roll_no = db.Column(db.String(50), nullable=False)
    department = db.Column(db.String(100), nullable=False)
    semester = db.Column(db.Integer, nullable=False)
    address = db.Column(db.Text, nullable=False)
    city = db.Column(db.String(50), nullable=False)
    state = db.Column(db.String(50), nullable=False)
    pincode = db.Column(db.String(10), nullable=False)
    country = db.Column(db.String(50), default='India')
    emergency_contact = db.Column(db.String(100), nullable=False)
    emergency_relation = db.Column(db.String(50), nullable=False)
    emergency_phone = db.Column(db.String(15), nullable=False)
    emergency_email = db.Column(db.String(100))
    blood_group = db.Column(db.String(5))
    medical_conditions = db.Column(db.Text)
    special_requirements = db.Column(db.Text)
    status = db.Column(db.String(20), default='pending')  # 'pending', 'approved', 'rejected', 'basic'
    registration_date = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Foreign keys
    room_id = db.Column(db.Integer, db.ForeignKey('room.id'))
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    
    # Relationships
    room = db.relationship('Room', back_populates='students')
    user = db.relationship('User', backref='student')
    attendance_records = db.relationship('Attendance', back_populates='student', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'student_id': self.student_id,
            'name': self.name,
            'date_of_birth': self.date_of_birth.isoformat() if self.date_of_birth else None,
            'gender': self.gender,
            'phone': self.phone,
            'email': self.email,
            'college': self.college,
            'course': self.course,
            'year': self.year,
            'roll_no': self.roll_no,
            'department': self.department,
            'semester': self.semester,
            'address': self.address,
            'city': self.city,
            'state': self.state,
            'pincode': self.pincode,
            'country': self.country,
            'emergency_contact': self.emergency_contact,
            'emergency_relation': self.emergency_relation,
            'emergency_phone': self.emergency_phone,
            'emergency_email': self.emergency_email,
            'blood_group': self.blood_group,
            'medical_conditions': self.medical_conditions,
            'special_requirements': self.special_requirements,
            'status': self.status,
            'room_number': self.room.room_number if self.room else None,
            'room_id': self.room_id,
            'registration_date': self.registration_date.isoformat() if self.registration_date else None
        }

class Room(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    room_number = db.Column(db.String(20), unique=True, nullable=False)
    capacity = db.Column(db.Integer, nullable=False, default=4)
    status = db.Column(db.String(20), default='available')  # 'available', 'partial', 'full'
    
    # Relationships
    students = db.relationship('Student', back_populates='room')

    @property
    def current_occupancy(self):
        return len(self.students)

    @property
    def available_beds(self):
        return self.capacity - self.current_occupancy

    def to_dict(self):
        return {
            'id': self.id,
            'room_number': self.room_number,
            'capacity': self.capacity,
            'current_occupancy': self.current_occupancy,
            'available_beds': self.available_beds,
            'status': self.status
        }

class Attendance(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(20), nullable=False)  # 'present', 'absent'
    location_verified = db.Column(db.Boolean, default=False)
    distance = db.Column(db.String(20))
    timestamp = db.Column(db.DateTime, default=datetime.now)
    
    # Relationships
    student = db.relationship('Student', back_populates='attendance_records')

    def to_dict(self):
        return {
            'id': self.id,
            'student_id': self.student.student_id if self.student else None,
            'student_name': self.student.name if self.student else None,
            'date': self.date.isoformat() if self.date else None,
            'status': self.status,
            'location_verified': self.location_verified,
            'distance': self.distance,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None,
            'formatted_time': self.timestamp.strftime('%H:%M:%S') if self.timestamp else 'N/A',
            'formatted_datetime': self.timestamp.strftime('%Y-%m-%d %H:%M:%S') if self.timestamp else 'N/A'
        }

def init_db():
    # Create all tables
    db.create_all()
    
    # Create admin user if not exists
    admin_user = User.query.filter_by(username='admin').first()
    if not admin_user:
        admin_user = User(username='admin', role='admin')
        admin_user.set_password('admin123')
        db.session.add(admin_user)
        print("✅ Admin user created: admin / admin123")
    
    # Create some sample rooms if not exists
    if Room.query.count() == 0:
        for i in range(1, 21):
            room = Room(room_number=f'R{i:03d}', capacity=4, status='available')
            db.session.add(room)
        print("✅ Sample rooms created")
    
    # Create a sample student for testing
    sample_student = Student.query.filter_by(student_id='S001').first()
    if not sample_student:
        sample_user = User(username='S001', role='student')
        sample_user.set_password('password123')
        db.session.add(sample_user)
        db.session.flush()  # Get the user ID
        
        sample_student = Student(
            student_id='S001',
            name='John Doe',
            date_of_birth=date(2000, 1, 1),
            gender='male',
            phone='1234567890',
            email='john.doe@sswcoe.edu.in',
            college='SSWCOE',
            course='Computer Engineering',
            year=2,
            roll_no='CE001',
            department='Computer Engineering',
            semester=3,
            address='Sample Address',
            city='Solapur',
            state='Maharashtra',
            pincode='413001',
            country='India',
            emergency_contact='Jane Doe',
            emergency_relation='Mother',
            emergency_phone='0987654321',
            status='approved',
            user_id=sample_user.id
        )
        db.session.add(sample_student)
        print("✅ Sample student created: S001 / password123")
    
    db.session.commit()
    print("✅ Database initialized successfully")