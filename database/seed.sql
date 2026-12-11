-- =====================================================================
-- QueueSaathi Pakistan - DEMO seed data
-- ALL records below are FICTIONAL DEMO DATA for development/demo only.
-- They are NOT real, verified businesses. Every demo password is: Demo@12345
-- Usage:  mysql -u root -p queuesaathi < database/seed.sql   (after schema.sql)
-- =====================================================================
SET NAMES utf8mb4;

INSERT INTO categories (id, name, slug, icon) VALUES
 (1,'Clinics & Hospitals','clinic','heart-pulse'),
 (2,'Banks','bank','landmark'),
 (3,'Government-type Services','government','building-2'),
 (4,'Utilities & Bills','utility','zap'),
 (5,'Salons & Barbers','salon','scissors'),
 (6,'Telecom Centres','telecom','smartphone');

INSERT INTO areas (city, name, latitude, longitude) VALUES
 ('Karachi','Saddar',24.860700,67.001100),
 ('Karachi','Clifton',24.813800,67.030000),
 ('Karachi','DHA Phase 6',24.800000,67.070000),
 ('Karachi','Gulshan-e-Iqbal',24.921500,67.092000),
 ('Karachi','North Nazimabad',24.940000,67.040000),
 ('Karachi','Korangi',24.830000,67.130000),
 ('Karachi','Malir',24.895000,67.200000),
 ('Karachi','PECHS',24.870000,67.060000);

-- Users (password for all: Demo@12345)
INSERT INTO users (id,name,email,phone,password_hash,role) VALUES
 (1,'[DEMO] Platform Admin','admin@demo.queuesaathi.pk','0300-0000001','$2b$10$cXACNUtnDBQZgbXgWNwS4.7I1.l18AUKMxiL8/Fk9UsBG5oFFD75S','SUPER_ADMIN'),
 (2,'[DEMO] Ayesha Customer','customer@demo.queuesaathi.pk','0300-0000002','$2b$10$cXACNUtnDBQZgbXgWNwS4.7I1.l18AUKMxiL8/Fk9UsBG5oFFD75S','CUSTOMER'),
 (3,'[DEMO] Bilal Customer','customer2@demo.queuesaathi.pk','0300-0000003','$2b$10$cXACNUtnDBQZgbXgWNwS4.7I1.l18AUKMxiL8/Fk9UsBG5oFFD75S','CUSTOMER'),
 (4,'[DEMO] Dr. Farhan (Clinic Owner)','owner@demo.queuesaathi.pk','0300-0000004','$2b$10$cXACNUtnDBQZgbXgWNwS4.7I1.l18AUKMxiL8/Fk9UsBG5oFFD75S','BUSINESS_OWNER'),
 (5,'[DEMO] Sana (Bank Owner)','owner2@demo.queuesaathi.pk','0300-0000005','$2b$10$cXACNUtnDBQZgbXgWNwS4.7I1.l18AUKMxiL8/Fk9UsBG5oFFD75S','BUSINESS_OWNER'),
 (6,'[DEMO] Imran Counter Staff','staff@demo.queuesaathi.pk','0300-0000006','$2b$10$cXACNUtnDBQZgbXgWNwS4.7I1.l18AUKMxiL8/Fk9UsBG5oFFD75S','COUNTER_STAFF'),
 (7,'[DEMO] Hina Org Admin','orgadmin@demo.queuesaathi.pk','0300-0000007','$2b$10$cXACNUtnDBQZgbXgWNwS4.7I1.l18AUKMxiL8/Fk9UsBG5oFFD75S','ORG_ADMIN'),
 (8,'[DEMO] Usman Counter Staff (Bank)','staff2@demo.queuesaathi.pk','0300-0000008','$2b$10$cXACNUtnDBQZgbXgWNwS4.7I1.l18AUKMxiL8/Fk9UsBG5oFFD75S','COUNTER_STAFF'),
 (9,'[DEMO] Pending Owner','owner3@demo.queuesaathi.pk','0300-0000009','$2b$10$cXACNUtnDBQZgbXgWNwS4.7I1.l18AUKMxiL8/Fk9UsBG5oFFD75S','BUSINESS_OWNER');

INSERT INTO organisations (id,owner_id,category_id,name,description,phone,email,is_government,is_demo,verification_status,reviewed_by,reviewed_at) VALUES
 (1,4,1,'[DEMO] Al-Shifa Family Clinic','Demo family clinic with OPD, lab and pharmacy counters.','021-1110001','clinic@demo.queuesaathi.pk',0,1,'APPROVED',1,NOW()),
 (2,5,2,'[DEMO] Karachi Demo Bank','Fictional bank used to demo token booking for cash and account services.','021-1110002','bank@demo.queuesaathi.pk',0,1,'APPROVED',1,NOW()),
 (3,4,3,'[DEMO] Citizen Registration Centre (unofficial demo listing)','Fictional government-type service centre. Not affiliated with, endorsed by, or integrated with NADRA or any government body.','021-1110003',NULL,1,1,'APPROVED',1,NOW()),
 (4,5,4,'[DEMO] Electricity Bill Facilitation Desk','Demo utility bill desk.','021-1110004',NULL,0,1,'APPROVED',1,NOW()),
 (5,9,5,'[DEMO] Style Studio (awaiting verification)','Demo salon - PENDING, so it is not shown in public search.','021-1110005',NULL,0,1,'PENDING',NULL,NULL);

INSERT INTO service_documents (organisation_id, doc_type, title, reference) VALUES
 (5,'Business registration','Demo registration certificate','DEMO-REF-0001 (reference only, no file)');

INSERT INTO branches (id,organisation_id,name,city,area,address,phone,latitude,longitude,online_booking_enabled) VALUES
 (1,1,'Gulshan Branch','Karachi','Gulshan-e-Iqbal','Block 13-D, Gulshan-e-Iqbal (demo address)','021-1110011',24.9180,67.0970,1),
 (2,1,'Clifton Branch','Karachi','Clifton','Block 5, Clifton (demo address)','021-1110012',24.8160,67.0290,1),
 (3,2,'Saddar Main Branch','Karachi','Saddar','Main Rd, Saddar (demo address)','021-1110021',24.8590,67.0130,1),
 (4,2,'DHA Branch','Karachi','DHA Phase 6','Khayaban-e-Shahbaz, DHA Phase 6 (demo address)','021-1110022',24.8010,67.0690,1),
 (5,3,'North Nazimabad Centre','Karachi','North Nazimabad','Block H, North Nazimabad (demo address)','021-1110031',24.9420,67.0380,0),
 (6,4,'PECHS Desk','Karachi','PECHS','PECHS Block 2 (demo address)','021-1110041',NULL,NULL,1);

-- Business hours: open every day 09:00-21:00 for demo convenience (Sunday closed for branch 5/6)
INSERT INTO business_hours (branch_id, day_of_week, opens_at, closes_at, is_closed)
SELECT b.id, d.n, '09:00:00', '21:00:00', IF(d.n = 0 AND b.id IN (5,6), 1, 0)
FROM branches b JOIN (SELECT 0 n UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6) d;

INSERT INTO services (id,organisation_id,branch_id,name,description,code_prefix,avg_service_minutes,max_tokens_per_day,online_booking_enabled) VALUES
 (1,1,1,'General OPD Consultation','Doctor consultation','OPD',10,80,1),
 (2,1,1,'Lab Sample Collection','Blood / urine sample','LAB',5,60,1),
 (3,1,2,'General OPD Consultation','Doctor consultation','OPD',12,60,1),
 (4,2,3,'Cash Deposit / Withdrawal','Counter cash services','CSH',4,150,1),
 (5,2,3,'Account Opening','New account enquiry','ACC',20,40,1),
 (6,2,4,'Cash Deposit / Withdrawal','Counter cash services','CSH',4,120,1),
 (7,3,5,'Registration Enquiry (demo)','Walk-in only demo service - online booking disabled','REG',15,100,0),
 (8,4,6,'Bill Payment Help','Demo bill help desk','BIL',NULL,100,1);

INSERT INTO counters (id,branch_id,name) VALUES
 (1,1,'Counter 1'),(2,1,'Counter 2'),(3,2,'Counter 1'),(4,3,'Cash 1'),(5,3,'Cash 2'),(6,4,'Cash 1'),(7,5,'Desk 1'),(8,6,'Desk 1');

INSERT INTO organisation_members (organisation_id,user_id,member_role,branch_id,counter_id) VALUES
 (1,4,'OWNER',NULL,NULL),
 (2,5,'OWNER',NULL,NULL),
 (3,4,'OWNER',NULL,NULL),
 (4,5,'OWNER',NULL,NULL),
 (5,9,'OWNER',NULL,NULL),
 (1,7,'ORG_ADMIN',NULL,NULL),
 (1,6,'COUNTER_STAFF',1,1),
 (2,8,'COUNTER_STAFF',3,4);
