-- Lululola for MySQL 8.0.16 or later. Use InnoDB and utf8mb4.
-- Run once on a new database. Stop on the first error.
-- This file does not copy rows from SQL Server or drop old databases.
SET NAMES utf8mb4;
SET SESSION time_zone = '+00:00';
SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';
CREATE DATABASE Lululola CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE Lululola;

CREATE TABLE `Users` (
    `Id` BIGINT AUTO_INCREMENT NOT NULL PRIMARY KEY,
    `Name` VARCHAR(100) NOT NULL,
    `Email` VARCHAR(254) NOT NULL,
    CONSTRAINT UQ_Users_Email UNIQUE (`Email`),
    `Phone` VARCHAR(20) NULL,
    `PasswordHash` VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `Role` VARCHAR(10) NOT NULL DEFAULT 'USER',
    `Enabled` BOOLEAN NOT NULL DEFAULT 1 CHECK (`Enabled` IN (0,1)),
    `MadeAt` DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    CONSTRAINT CK_Users_Role CHECK (`Role` IN ('USER','ADMIN')),
    CONSTRAINT CK_Users_Name CHECK (CHAR_LENGTH(LTRIM(RTRIM(`Name`))) > 0),
    CONSTRAINT CK_Users_Email CHECK (`Email` = LOWER(LTRIM(RTRIM(`Email`))) AND `Email` LIKE '_%@_%._%'),
    CONSTRAINT CK_Users_Hash CHECK (CHAR_LENGTH(`PasswordHash`) >= 60 AND
        (LEFT(`PasswordHash`,10) = '$argon2id$' OR LEFT(`PasswordHash`,4) IN ('$2a$','$2b$','$2y$')))
) ENGINE=InnoDB;
CREATE TABLE `Places` (
    `Id` BIGINT AUTO_INCREMENT NOT NULL PRIMARY KEY,
    `Name` VARCHAR(150) NOT NULL,
    `Address` VARCHAR(300) NOT NULL,
    `Enabled` BOOLEAN NOT NULL DEFAULT 1 CHECK (`Enabled` IN (0,1))
) ENGINE=InnoDB;
CREATE TABLE `Shows` (
    `Id` BIGINT AUTO_INCREMENT NOT NULL PRIMARY KEY,
    `Name` VARCHAR(200) NOT NULL,
    `Info` VARCHAR(2000) NULL,
    `ImageUrl` VARCHAR(1000) NULL,
    `Enabled` BOOLEAN NOT NULL DEFAULT 1 CHECK (`Enabled` IN (0,1))
) ENGINE=InnoDB;
CREATE TABLE `SeatMaps` (
    `Id` BIGINT AUTO_INCREMENT NOT NULL PRIMARY KEY,
    `PlaceId` BIGINT NOT NULL,
    `Name` VARCHAR(100) NOT NULL,
    `Width` DECIMAL(10,2) NOT NULL,
    `Height` DECIMAL(10,2) NOT NULL,
    CONSTRAINT FK_SeatMaps_Places FOREIGN KEY (`PlaceId`) REFERENCES `Places`(`Id`),
    CONSTRAINT CK_SeatMaps_Size CHECK (`Width` > 0 AND `Height` > 0)
) ENGINE=InnoDB;
CREATE TABLE `Areas` (
    `Id` BIGINT AUTO_INCREMENT NOT NULL PRIMARY KEY,
    `SeatMapId` BIGINT NOT NULL,
    `Name` VARCHAR(50) NOT NULL,
    `Color` VARCHAR(7) NOT NULL,
    CONSTRAINT FK_Areas_SeatMaps FOREIGN KEY (`SeatMapId`) REFERENCES `SeatMaps`(`Id`),
    CONSTRAINT UQ_Areas_Map UNIQUE (`Id`,`SeatMapId`),
    CONSTRAINT UQ_Areas_Name UNIQUE (`SeatMapId`,`Name`),
    CONSTRAINT CK_Areas_Color CHECK (CHAR_LENGTH(`Color`)=7 AND LEFT(`Color`,1)='#' AND
        REGEXP_LIKE(`Color`, '^#[0-9A-Fa-f]{6}$', 'c'))
) ENGINE=InnoDB;
CREATE TABLE `Seats` (
    `Id` BIGINT AUTO_INCREMENT NOT NULL PRIMARY KEY,
    `SeatMapId` BIGINT NOT NULL,
    `AreaId` BIGINT NOT NULL,
    `Name` VARCHAR(20) NOT NULL,
    `X` DECIMAL(10,2) NOT NULL,
    `Y` DECIMAL(10,2) NOT NULL,
    CONSTRAINT FK_Seats_Areas FOREIGN KEY (`AreaId`,`SeatMapId`) REFERENCES `Areas`(`Id`,`SeatMapId`),
    CONSTRAINT UQ_Seats_Map UNIQUE (`Id`,`SeatMapId`,`AreaId`),
    CONSTRAINT UQ_Seats_Name UNIQUE (`SeatMapId`,`Name`),
    CONSTRAINT CK_Seats_Point CHECK (`X` >= 0 AND `Y` >= 0)
) ENGINE=InnoDB;
CREATE TABLE `ShowTimes` (
    `Id` BIGINT AUTO_INCREMENT NOT NULL PRIMARY KEY,
    `ShowId` BIGINT NOT NULL,
    `SeatMapId` BIGINT NOT NULL,
    `StartAt` DATETIME(3) NOT NULL,
    `EndAt` DATETIME(3) NOT NULL,
    `State` VARCHAR(10) NOT NULL DEFAULT 'OPEN',
    CONSTRAINT FK_ShowTimes_Shows FOREIGN KEY (`ShowId`) REFERENCES `Shows`(`Id`),
    CONSTRAINT FK_ShowTimes_SeatMaps FOREIGN KEY (`SeatMapId`) REFERENCES `SeatMaps`(`Id`),
    CONSTRAINT UQ_ShowTimes_Map UNIQUE (`Id`,`SeatMapId`),
    CONSTRAINT CK_ShowTimes_Time CHECK (`EndAt` > `StartAt`),
    CONSTRAINT CK_ShowTimes_State CHECK (`State` IN ('OPEN','CLOSED'))
) ENGINE=InnoDB;
CREATE TABLE `SeatPrices` (
    `ShowTimeId` BIGINT NOT NULL,
    `AreaId` BIGINT NOT NULL,
    `SeatMapId` BIGINT NOT NULL,
    `Price` DECIMAL(18,0) NOT NULL,
    PRIMARY KEY (`ShowTimeId`,`AreaId`),
    CONSTRAINT UQ_SeatPrices_Map UNIQUE (`ShowTimeId`,`AreaId`,`SeatMapId`),
    CONSTRAINT FK_SeatPrices_ShowTimes FOREIGN KEY (`ShowTimeId`,`SeatMapId`) REFERENCES `ShowTimes`(`Id`,`SeatMapId`),
    CONSTRAINT FK_SeatPrices_Areas FOREIGN KEY (`AreaId`,`SeatMapId`) REFERENCES `Areas`(`Id`,`SeatMapId`),
    CONSTRAINT CK_SeatPrices_Price CHECK (`Price` >= 0 AND `Price` <= 1000000000000)
) ENGINE=InnoDB;
CREATE TABLE `Orders` (
    `Id` BIGINT AUTO_INCREMENT NOT NULL PRIMARY KEY,
    `UserId` BIGINT NOT NULL,
    `ShowTimeId` BIGINT NOT NULL,
    `BuyerName` VARCHAR(100) NOT NULL,
    `Phone` VARCHAR(20) NOT NULL,
    `Email` VARCHAR(254) NOT NULL,
    `State` VARCHAR(10) NOT NULL DEFAULT 'HELD',
    `Active` BOOLEAN NOT NULL DEFAULT 1,
    `Total` DECIMAL(18,0) NOT NULL,
    `MadeAt` DATETIME(3) NOT NULL,
    `HoldUntil` DATETIME(3) NOT NULL,
    `PaidAt` DATETIME(3) NULL,
    `MailState` VARCHAR(10) NOT NULL DEFAULT 'NONE',
    `MailAt` DATETIME(3) NULL,
    `MailNote` VARCHAR(500) NULL,
    CONSTRAINT FK_Orders_Users FOREIGN KEY (`UserId`) REFERENCES `Users`(`Id`),
    CONSTRAINT FK_Orders_ShowTimes FOREIGN KEY (`ShowTimeId`) REFERENCES `ShowTimes`(`Id`),
    CONSTRAINT UQ_Orders_Time UNIQUE (`Id`,`ShowTimeId`),
    CONSTRAINT CK_Orders_State CHECK (`State` IN ('HELD','REVIEW','PAID','EXPIRED','VOID','REJECTED')),
    CONSTRAINT CK_Orders_Active CHECK ((`State` IN ('HELD','REVIEW') AND `Active`=1) OR
        (`State` IN ('PAID','EXPIRED','VOID','REJECTED') AND `Active`=0)),
    CONSTRAINT CK_Orders_Total CHECK (`Total` >= 0),
    CONSTRAINT CK_Orders_Hold CHECK (`HoldUntil` = DATE_ADD(`MadeAt`, INTERVAL 15 MINUTE)),
    CONSTRAINT CK_Orders_Paid CHECK ((`State`='PAID' AND `PaidAt` IS NOT NULL AND `PaidAt`>=`MadeAt`) OR
        (`State`<>'PAID' AND `PaidAt` IS NULL)),
    CONSTRAINT CK_Orders_Buyer CHECK (CHAR_LENGTH(LTRIM(RTRIM(`BuyerName`)))>0 AND CHAR_LENGTH(LTRIM(RTRIM(`Phone`)))>0 AND `Email` LIKE '_%@_%._%'),
    CONSTRAINT CK_Orders_Mail CHECK ((`State`<>'PAID' AND `MailState`='NONE' AND `MailAt` IS NULL) OR
        (`State`='PAID' AND ((`MailState` IN ('WAIT','FAIL') AND `MailAt` IS NULL) OR (`MailState`='SENT' AND `MailAt` IS NOT NULL AND `MailAt`>=`PaidAt`))))
) ENGINE=InnoDB;
ALTER TABLE `Orders` ADD `ActiveUser` BIGINT GENERATED ALWAYS AS (CASE WHEN `Active`=1 THEN `UserId` ELSE NULL END) VIRTUAL;
CREATE UNIQUE INDEX UX_Orders_Active ON `Orders`(`ActiveUser`);
CREATE INDEX IX_Orders_Hold ON `Orders`(`State`,`HoldUntil`);
CREATE INDEX IX_Orders_Time ON `Orders`(`ShowTimeId`,`State`);
CREATE INDEX IX_Orders_Mail ON `Orders`(`MailState`,`PaidAt`);
CREATE INDEX IX_Orders_User ON `Orders`(`UserId`,`MadeAt`);
CREATE TABLE `ShowSeats` (
    `ShowTimeId` BIGINT NOT NULL,
    `SeatId` BIGINT NOT NULL,
    `SeatMapId` BIGINT NOT NULL,
    `AreaId` BIGINT NOT NULL,
    `State` VARCHAR(10) NOT NULL DEFAULT 'AVAILABLE',
    `OrderId` BIGINT NULL,
    PRIMARY KEY (`ShowTimeId`,`SeatId`),
    CONSTRAINT FK_ShowSeats_Seats FOREIGN KEY (`SeatId`,`SeatMapId`,`AreaId`) REFERENCES `Seats`(`Id`,`SeatMapId`,`AreaId`),
    CONSTRAINT FK_ShowSeats_Prices FOREIGN KEY (`ShowTimeId`,`AreaId`,`SeatMapId`) REFERENCES `SeatPrices`(`ShowTimeId`,`AreaId`,`SeatMapId`),
    CONSTRAINT CK_ShowSeats_State CHECK (`State` IN ('AVAILABLE','HELD','REVIEW','SOLD','BLOCKED')),
    CONSTRAINT CK_ShowSeats_Order CHECK ((`State` IN ('AVAILABLE','BLOCKED') AND `OrderId` IS NULL) OR
        (`State` IN ('HELD','REVIEW','SOLD') AND `OrderId` IS NOT NULL))
) ENGINE=InnoDB;
CREATE TABLE `OrderSeats` (
    `OrderId` BIGINT NOT NULL,
    `ShowTimeId` BIGINT NOT NULL,
    `SeatId` BIGINT NOT NULL,
    `Slot` TINYINT NOT NULL,
    `Price` DECIMAL(18,0) NOT NULL,
    PRIMARY KEY (`OrderId`,`ShowTimeId`,`SeatId`),
    CONSTRAINT UQ_OrderSeats_Slot UNIQUE (`OrderId`,`Slot`),
    CONSTRAINT FK_OrderSeats_Orders FOREIGN KEY (`OrderId`,`ShowTimeId`) REFERENCES `Orders`(`Id`,`ShowTimeId`),
    CONSTRAINT FK_OrderSeats_ShowSeats FOREIGN KEY (`ShowTimeId`,`SeatId`) REFERENCES `ShowSeats`(`ShowTimeId`,`SeatId`),
    CONSTRAINT CK_OrderSeats_Slot CHECK (`Slot` BETWEEN 1 AND 6),
    CONSTRAINT CK_OrderSeats_Price CHECK (`Price` >= 0 AND `Price` <= 1000000000000)
) ENGINE=InnoDB;
-- Add this key last. OrderSeats keeps old orders; ShowSeats keeps one owner.
ALTER TABLE `ShowSeats` ADD CONSTRAINT FK_ShowSeats_OrderSeats
    FOREIGN KEY (`OrderId`,`ShowTimeId`,`SeatId`) REFERENCES `OrderSeats`(`OrderId`,`ShowTimeId`,`SeatId`);
CREATE INDEX IX_ShowSeats_Order ON `ShowSeats`(`OrderId`,`ShowTimeId`,`SeatId`);
CREATE INDEX IX_ShowSeats_State ON `ShowSeats`(`ShowTimeId`,`State`);
CREATE INDEX IX_ShowSeats_Price ON `ShowSeats`(`ShowTimeId`,`AreaId`,`SeatMapId`);
CREATE INDEX IX_ShowSeats_Seat ON `ShowSeats`(`SeatId`,`SeatMapId`,`AreaId`);
CREATE INDEX IX_OrderSeats_Seat ON `OrderSeats`(`ShowTimeId`,`SeatId`);
CREATE TABLE `Payments` (
    `Id` BIGINT AUTO_INCREMENT NOT NULL PRIMARY KEY,
    `OrderId` BIGINT NOT NULL,
    CONSTRAINT UQ_Payments_Order UNIQUE (`OrderId`),
    `Amount` DECIMAL(18,0) NOT NULL,
    `State` VARCHAR(10) NOT NULL DEFAULT 'WAIT',
    `SentAt` DATETIME(3) NOT NULL,
    `CheckAt` DATETIME(3) NULL,
    `CheckBy` BIGINT NULL,
    `Note` VARCHAR(500) NULL,
    CONSTRAINT FK_Payments_Orders FOREIGN KEY (`OrderId`) REFERENCES `Orders`(`Id`),
    CONSTRAINT FK_Payments_Users FOREIGN KEY (`CheckBy`) REFERENCES `Users`(`Id`),
    CONSTRAINT CK_Payments_Amount CHECK (`Amount`>=0),
    CONSTRAINT CK_Payments_State CHECK ((`State`='WAIT' AND `CheckAt` IS NULL AND `CheckBy` IS NULL) OR
        (`State` IN ('OK','NO') AND `CheckAt` IS NOT NULL AND `CheckBy` IS NOT NULL AND `CheckAt`>=`SentAt`))
) ENGINE=InnoDB;
CREATE INDEX IX_Payments_Wait ON `Payments`(`State`,`SentAt`);
CREATE INDEX IX_Payments_User ON `Payments`(`CheckBy`);
CREATE INDEX IX_SeatMaps_Place ON `SeatMaps`(`PlaceId`);
CREATE INDEX IX_Seats_Area ON `Seats`(`AreaId`,`SeatMapId`);
CREATE INDEX IX_SeatPrices_Area ON `SeatPrices`(`AreaId`,`SeatMapId`);
CREATE INDEX IX_ShowTimes_Show ON `ShowTimes`(`ShowId`,`StartAt`);
CREATE INDEX IX_ShowTimes_Map ON `ShowTimes`(`SeatMapId`,`StartAt`);

DELIMITER $$

-- Internal helper. Do not grant this helper to app roles.
CREATE PROCEDURE ClearHolds(IN p_Now DATETIME(3))
SQL SECURITY DEFINER
BEGIN
    UPDATE ShowSeats s JOIN Orders o ON o.Id=s.OrderId
    SET s.State='AVAILABLE',s.OrderId=NULL
    WHERE o.State='HELD' AND o.HoldUntil<=p_Now AND s.State='HELD';
    UPDATE Orders SET State='EXPIRED',Active=0
    WHERE State='HELD' AND HoldUntil<=p_Now;
END$$

CREATE PROCEDURE ExpireOrders()
SQL SECURITY DEFINER
sale: BEGIN
    DECLARE v_lock INT DEFAULT 0;
    DECLARE v_started BOOLEAN DEFAULT FALSE;
    DECLARE v_lock_name VARCHAR(64);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        IF v_started THEN ROLLBACK; END IF;
        IF v_lock = 1 THEN DO RELEASE_LOCK(v_lock_name); END IF;
        RESIGNAL;
    END;
    -- Do not call inside an open transaction.
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
    SET v_lock_name = CONCAT(LEFT(DATABASE(), 57), '.Sales');
    SELECT GET_LOCK(v_lock_name, 10) INTO v_lock;
    IF COALESCE(v_lock, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50100, MESSAGE_TEXT='Sales are busy. Please try again.';
    END IF;
    START TRANSACTION;
    SET v_started = TRUE;
        CALL ClearHolds(UTC_TIMESTAMP(3));
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
END$$

CREATE PROCEDURE NewOrder(IN p_UserId BIGINT, IN p_ShowTimeId BIGINT,
    IN p_BuyerName VARCHAR(100), IN p_Phone VARCHAR(20), IN p_Email VARCHAR(254),
    IN p_Seat1 BIGINT, IN p_Seat2 BIGINT, IN p_Seat3 BIGINT,
    IN p_Seat4 BIGINT, IN p_Seat5 BIGINT, IN p_Seat6 BIGINT,
    OUT p_OrderId BIGINT)
SQL SECURITY DEFINER
sale: BEGIN
    DECLARE v_lock INT DEFAULT 0;
    DECLARE v_started BOOLEAN DEFAULT FALSE;
    DECLARE v_lock_name VARCHAR(64);
    DECLARE v_now DATETIME(3);
    DECLARE v_count INT;
    DECLARE v_distinct INT;
    DECLARE v_free INT;
    DECLARE v_total DECIMAL(18,0);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        IF v_started THEN ROLLBACK; END IF;
        IF v_lock = 1 THEN DO RELEASE_LOCK(v_lock_name); END IF;
        RESIGNAL;
    END;
    -- Do not call inside a caller-owned transaction.
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
    SET v_lock_name = CONCAT(LEFT(DATABASE(), 57), '.Sales');
    SELECT GET_LOCK(v_lock_name, 10) INTO v_lock;
    IF COALESCE(v_lock, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50100, MESSAGE_TEXT='Sales are busy. Please try again.';
    END IF;
    START TRANSACTION;
    SET v_started = TRUE;
        SET p_OrderId=NULL;
        SET v_now=UTC_TIMESTAMP(3);
        CALL ClearHolds(v_now);
        IF NOT EXISTS(SELECT 1 FROM Users WHERE Id=p_UserId AND Enabled=1) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50101, MESSAGE_TEXT='Please sign in with an active user.';
        END IF;
        IF EXISTS(SELECT 1 FROM Orders WHERE UserId=p_UserId AND Active=1) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50102, MESSAGE_TEXT='This user already has an active order.';
        END IF;
        IF NOT EXISTS(
            SELECT 1 FROM ShowTimes t JOIN Shows h ON h.Id=t.ShowId
            JOIN SeatMaps m ON m.Id=t.SeatMapId JOIN Places p ON p.Id=m.PlaceId
            WHERE t.Id=p_ShowTimeId AND t.State='OPEN' AND h.Enabled=1 AND p.Enabled=1
              AND v_now<DATE_SUB(t.StartAt,INTERVAL 2 HOUR)) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50103, MESSAGE_TEXT='This show time is closed for new orders.';
        END IF;
        IF p_BuyerName IS NULL OR CHAR_LENGTH(TRIM(p_BuyerName))=0
           OR p_Phone IS NULL OR CHAR_LENGTH(TRIM(p_Phone))=0
           OR p_Email IS NULL OR p_Email NOT LIKE '_%@_%._%' THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50104, MESSAGE_TEXT='Please enter a name, phone and email.';
        END IF;
        SELECT COUNT(SeatId),COUNT(DISTINCT SeatId) INTO v_count,v_distinct FROM (SELECT 1 Slot,p_Seat1 SeatId UNION ALL SELECT 2,p_Seat2 UNION ALL SELECT 3,p_Seat3 UNION ALL SELECT 4,p_Seat4 UNION ALL SELECT 5,p_Seat5 UNION ALL SELECT 6,p_Seat6) k;
        IF v_count NOT BETWEEN 1 AND 6 OR v_count<>v_distinct THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50105, MESSAGE_TEXT='Pick one to six different seats.';
        END IF;
        SELECT COUNT(*),SUM(p.Price) INTO v_free,v_total
        FROM (SELECT 1 Slot,p_Seat1 SeatId UNION ALL SELECT 2,p_Seat2 UNION ALL SELECT 3,p_Seat3 UNION ALL SELECT 4,p_Seat4 UNION ALL SELECT 5,p_Seat5 UNION ALL SELECT 6,p_Seat6) k
        JOIN ShowSeats s ON s.ShowTimeId=p_ShowTimeId AND s.SeatId=k.SeatId
        JOIN SeatPrices p ON p.ShowTimeId=s.ShowTimeId AND p.AreaId=s.AreaId
        WHERE s.State='AVAILABLE' AND s.OrderId IS NULL;
        IF v_count<>v_free THEN SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50106, MESSAGE_TEXT='A seat is not free. Please pick again.'; END IF;
        INSERT INTO Orders(UserId,ShowTimeId,BuyerName,Phone,Email,Total,MadeAt,HoldUntil)
        VALUES(p_UserId,p_ShowTimeId,p_BuyerName,p_Phone,LOWER(TRIM(p_Email)),
               v_total,v_now,DATE_ADD(v_now,INTERVAL 15 MINUTE));
        SET p_OrderId=LAST_INSERT_ID();
        INSERT INTO OrderSeats(OrderId,ShowTimeId,SeatId,Slot,Price)
        SELECT p_OrderId,p_ShowTimeId,s.SeatId,k.Slot,p.Price FROM (SELECT 1 Slot,p_Seat1 SeatId UNION ALL SELECT 2,p_Seat2 UNION ALL SELECT 3,p_Seat3 UNION ALL SELECT 4,p_Seat4 UNION ALL SELECT 5,p_Seat5 UNION ALL SELECT 6,p_Seat6) k
        JOIN ShowSeats s ON s.ShowTimeId=p_ShowTimeId AND s.SeatId=k.SeatId
        JOIN SeatPrices p ON p.ShowTimeId=s.ShowTimeId AND p.AreaId=s.AreaId;
        UPDATE ShowSeats SET State='HELD',OrderId=p_OrderId
        WHERE ShowTimeId=p_ShowTimeId AND State='AVAILABLE' AND OrderId IS NULL
          AND SeatId IN(p_Seat1,p_Seat2,p_Seat3,p_Seat4,p_Seat5,p_Seat6);
        IF ROW_COUNT()<>v_count THEN SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50107, MESSAGE_TEXT='The seats changed. Please try again.'; END IF;
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
END$$

CREATE PROCEDURE SendPayment(IN p_UserId BIGINT, IN p_OrderId BIGINT)
SQL SECURITY DEFINER
sale: BEGIN
    DECLARE v_lock INT DEFAULT 0;
    DECLARE v_started BOOLEAN DEFAULT FALSE;
    DECLARE v_lock_name VARCHAR(64);
    DECLARE v_now DATETIME(3);
    DECLARE v_state VARCHAR(10) DEFAULT NULL;
    DECLARE v_until DATETIME(3);
    DECLARE v_total DECIMAL(18,0);
    DECLARE v_count INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        IF v_started THEN ROLLBACK; END IF;
        IF v_lock = 1 THEN DO RELEASE_LOCK(v_lock_name); END IF;
        RESIGNAL;
    END;
    -- Do not call inside a caller-owned transaction.
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
    SET v_lock_name = CONCAT(LEFT(DATABASE(), 57), '.Sales');
    SELECT GET_LOCK(v_lock_name, 10) INTO v_lock;
    IF COALESCE(v_lock, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50100, MESSAGE_TEXT='Sales are busy. Please try again.';
    END IF;
    START TRANSACTION;
    SET v_started = TRUE;
        SET v_now=UTC_TIMESTAMP(3);
        SET v_state=(SELECT State FROM Orders WHERE Id=p_OrderId AND UserId=p_UserId);
        IF v_state IS NULL OR NOT EXISTS(SELECT 1 FROM Users WHERE Id=p_UserId AND Enabled=1) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50108, MESSAGE_TEXT='Order or active user not found.';
        END IF;
        IF v_state IN('REVIEW','PAID') THEN
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
            LEAVE sale;
        END IF;
        SELECT HoldUntil,Total INTO v_until,v_total FROM Orders WHERE Id=p_OrderId;
        IF v_state<>'HELD' OR v_now>=v_until THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50109, MESSAGE_TEXT='The hold has ended. Please make a new order.';
        END IF;
        SELECT COUNT(*) INTO v_count FROM OrderSeats WHERE OrderId=p_OrderId;
        IF v_count NOT BETWEEN 1 AND 6 OR v_count<>(
            SELECT COUNT(*) FROM ShowSeats WHERE OrderId=p_OrderId AND State='HELD') THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50110, MESSAGE_TEXT='The order seats do not match.';
        END IF;
        IF v_total<>(SELECT SUM(Price) FROM OrderSeats WHERE OrderId=p_OrderId) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50111, MESSAGE_TEXT='The order total does not match.';
        END IF;
        INSERT INTO Payments(OrderId,Amount,SentAt) VALUES(p_OrderId,v_total,v_now);
        UPDATE ShowSeats SET State='REVIEW' WHERE OrderId=p_OrderId;
        UPDATE Orders SET State='REVIEW' WHERE Id=p_OrderId;
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
END$$

CREATE PROCEDURE CheckPayment(IN p_AdminId BIGINT, IN p_OrderId BIGINT, IN p_Approve BOOLEAN, IN p_Note VARCHAR(500))
SQL SECURITY DEFINER
sale: BEGIN
    DECLARE v_lock INT DEFAULT 0;
    DECLARE v_started BOOLEAN DEFAULT FALSE;
    DECLARE v_lock_name VARCHAR(64);
    DECLARE v_now DATETIME(3);
    DECLARE v_count INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        IF v_started THEN ROLLBACK; END IF;
        IF v_lock = 1 THEN DO RELEASE_LOCK(v_lock_name); END IF;
        RESIGNAL;
    END;
    -- Do not call inside a caller-owned transaction.
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
    SET v_lock_name = CONCAT(LEFT(DATABASE(), 57), '.Sales');
    SELECT GET_LOCK(v_lock_name, 10) INTO v_lock;
    IF COALESCE(v_lock, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50100, MESSAGE_TEXT='Sales are busy. Please try again.';
    END IF;
    START TRANSACTION;
    SET v_started = TRUE;
        SET v_now=UTC_TIMESTAMP(3);
        IF p_Approve IS NULL OR p_Approve NOT IN(0,1) THEN SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50112, MESSAGE_TEXT='Please choose yes or no.'; END IF;
        IF NOT EXISTS(SELECT 1 FROM Users WHERE Id=p_AdminId AND `Role`='ADMIN' AND Enabled=1) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50113, MESSAGE_TEXT='An active admin is needed.';
        END IF;
        IF EXISTS(SELECT 1 FROM Payments WHERE OrderId=p_OrderId
                  AND State=CASE WHEN p_Approve=1 THEN 'OK' ELSE 'NO' END) THEN
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
            LEAVE sale;
        END IF;
        IF NOT EXISTS(
            SELECT 1 FROM Orders o JOIN Payments p ON p.OrderId=o.Id
            WHERE o.Id=p_OrderId AND o.State='REVIEW' AND p.State='WAIT' AND p.Amount=o.Total) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50114, MESSAGE_TEXT='This payment is not waiting for review.';
        END IF;
        SELECT COUNT(*) INTO v_count FROM OrderSeats WHERE OrderId=p_OrderId;
        IF v_count NOT BETWEEN 1 AND 6 OR v_count<>(
            SELECT COUNT(*) FROM ShowSeats WHERE OrderId=p_OrderId AND State='REVIEW') THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50115, MESSAGE_TEXT='The order seats do not match.';
        END IF;
        UPDATE Payments SET State=CASE WHEN p_Approve=1 THEN 'OK' ELSE 'NO' END,
            CheckAt=v_now,CheckBy=p_AdminId,Note=p_Note WHERE OrderId=p_OrderId;
        UPDATE ShowSeats SET State=CASE WHEN p_Approve=1 THEN 'SOLD' ELSE 'AVAILABLE' END,
            OrderId=CASE WHEN p_Approve=1 THEN p_OrderId ELSE NULL END WHERE OrderId=p_OrderId;
        UPDATE Orders SET State=CASE WHEN p_Approve=1 THEN 'PAID' ELSE 'REJECTED' END,
            Active=0,PaidAt=CASE WHEN p_Approve=1 THEN v_now ELSE NULL END,
            MailState=CASE WHEN p_Approve=1 THEN 'WAIT' ELSE 'NONE' END WHERE Id=p_OrderId;
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
END$$

CREATE PROCEDURE VoidOrder(IN p_UserId BIGINT, IN p_OrderId BIGINT)
SQL SECURITY DEFINER
sale: BEGIN
    DECLARE v_lock INT DEFAULT 0;
    DECLARE v_started BOOLEAN DEFAULT FALSE;
    DECLARE v_lock_name VARCHAR(64);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        IF v_started THEN ROLLBACK; END IF;
        IF v_lock = 1 THEN DO RELEASE_LOCK(v_lock_name); END IF;
        RESIGNAL;
    END;
    -- Do not call inside a caller-owned transaction.
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
    SET v_lock_name = CONCAT(LEFT(DATABASE(), 57), '.Sales');
    SELECT GET_LOCK(v_lock_name, 10) INTO v_lock;
    IF COALESCE(v_lock, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50100, MESSAGE_TEXT='Sales are busy. Please try again.';
    END IF;
    START TRANSACTION;
    SET v_started = TRUE;
        IF NOT EXISTS(SELECT 1 FROM Users WHERE Id=p_UserId AND Enabled=1) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50116, MESSAGE_TEXT='An active user is needed.';
        END IF;
        IF NOT EXISTS(SELECT 1 FROM Orders WHERE Id=p_OrderId AND UserId=p_UserId AND State='HELD') THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50117, MESSAGE_TEXT='Only a held order can be closed by its buyer.';
        END IF;
        UPDATE ShowSeats SET State='AVAILABLE',OrderId=NULL WHERE OrderId=p_OrderId;
        UPDATE Orders SET State=CASE WHEN HoldUntil<=UTC_TIMESTAMP(3) THEN 'EXPIRED' ELSE 'VOID' END,
            Active=0 WHERE Id=p_OrderId;
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
END$$

CREATE PROCEDURE SetSeatBlock(IN p_AdminId BIGINT, IN p_ShowTimeId BIGINT, IN p_SeatId BIGINT, IN p_Blocked BOOLEAN)
SQL SECURITY DEFINER
sale: BEGIN
    DECLARE v_lock INT DEFAULT 0;
    DECLARE v_started BOOLEAN DEFAULT FALSE;
    DECLARE v_lock_name VARCHAR(64);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        IF v_started THEN ROLLBACK; END IF;
        IF v_lock = 1 THEN DO RELEASE_LOCK(v_lock_name); END IF;
        RESIGNAL;
    END;
    -- Do not call inside a caller-owned transaction.
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
    SET v_lock_name = CONCAT(LEFT(DATABASE(), 57), '.Sales');
    SELECT GET_LOCK(v_lock_name, 10) INTO v_lock;
    IF COALESCE(v_lock, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50100, MESSAGE_TEXT='Sales are busy. Please try again.';
    END IF;
    START TRANSACTION;
    SET v_started = TRUE;
        IF p_Blocked IS NULL OR p_Blocked NOT IN(0,1) THEN SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50118, MESSAGE_TEXT='Please choose yes or no.'; END IF;
        IF NOT EXISTS(SELECT 1 FROM Users WHERE Id=p_AdminId AND `Role`='ADMIN' AND Enabled=1) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50119, MESSAGE_TEXT='An active admin is needed.';
        END IF;
        IF NOT EXISTS(SELECT 1 FROM ShowSeats WHERE ShowTimeId=p_ShowTimeId AND SeatId=p_SeatId
                      AND State IN('AVAILABLE','BLOCKED') AND OrderId IS NULL) THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50120, MESSAGE_TEXT='Only a free seat can be blocked or opened.';
        END IF;
        UPDATE ShowSeats SET State=CASE WHEN p_Blocked=1 THEN 'BLOCKED' ELSE 'AVAILABLE' END
        WHERE ShowTimeId=p_ShowTimeId AND SeatId=p_SeatId;
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
END$$

CREATE PROCEDURE SetMail(IN p_OrderId BIGINT, IN p_Sent BOOLEAN, IN p_Note VARCHAR(500))
SQL SECURITY DEFINER
sale: BEGIN
    DECLARE v_lock INT DEFAULT 0;
    DECLARE v_started BOOLEAN DEFAULT FALSE;
    DECLARE v_lock_name VARCHAR(64);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        IF v_started THEN ROLLBACK; END IF;
        IF v_lock = 1 THEN DO RELEASE_LOCK(v_lock_name); END IF;
        RESIGNAL;
    END;
    -- Do not call inside a caller-owned transaction.
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
    SET v_lock_name = CONCAT(LEFT(DATABASE(), 57), '.Sales');
    SELECT GET_LOCK(v_lock_name, 10) INTO v_lock;
    IF COALESCE(v_lock, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50100, MESSAGE_TEXT='Sales are busy. Please try again.';
    END IF;
    START TRANSACTION;
    SET v_started = TRUE;
        IF p_Sent IS NULL OR p_Sent NOT IN(0,1) THEN SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50121, MESSAGE_TEXT='Please choose yes or no.'; END IF;
        IF NOT EXISTS(SELECT 1 FROM Orders WHERE Id=p_OrderId AND State='PAID') THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50122, MESSAGE_TEXT='Only a paid order can have a receipt email.';
        END IF;
        UPDATE Orders SET MailState=CASE WHEN p_Sent=1 THEN 'SENT' ELSE 'FAIL' END,
            MailAt=CASE WHEN p_Sent=1 THEN UTC_TIMESTAMP(3) ELSE NULL END,MailNote=p_Note
        WHERE Id=p_OrderId AND MailState<>'SENT';
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
END$$

CREATE PROCEDURE SeedDemo()
SQL SECURITY DEFINER
sale: BEGIN
    DECLARE v_lock INT DEFAULT 0;
    DECLARE v_started BOOLEAN DEFAULT FALSE;
    DECLARE v_lock_name VARCHAR(64);
    DECLARE v_hash VARCHAR(255);
    DECLARE v_place BIGINT;
    DECLARE v_map BIGINT;
    DECLARE v_front BIGINT;
    DECLARE v_back BIGINT;
    DECLARE v_show BIGINT;
    DECLARE v_time BIGINT;
    DECLARE v_soon BIGINT;
    DECLARE v_now DATETIME(3);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        IF v_started THEN ROLLBACK; END IF;
        IF v_lock = 1 THEN DO RELEASE_LOCK(v_lock_name); END IF;
        RESIGNAL;
    END;
    -- Do not call inside a caller-owned transaction.
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
    SET v_lock_name = CONCAT(LEFT(DATABASE(), 57), '.Sales');
    SELECT GET_LOCK(v_lock_name, 10) INTO v_lock;
    IF COALESCE(v_lock, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50100, MESSAGE_TEXT='Sales are busy. Please try again.';
    END IF;
    START TRANSACTION;
    SET v_started = TRUE;
        IF EXISTS(SELECT 1 FROM Users WHERE Email='buyer@example.test') THEN
            SIGNAL SQLSTATE '45000' SET MYSQL_ERRNO=50123, MESSAGE_TEXT='Demo rows already exist. No rows added.';
        END IF;
        SET v_hash='$argon2id$v=19$m=65536,t=3,p=1$DEMO_ONLY_NOT_A_REAL_SALT$DEMO_ONLY_NOT_A_REAL_HASH';
        INSERT INTO Users(Name,Email,Phone,PasswordHash,`Role`,Enabled) VALUES
            ('Khách thử 1','buyer@example.test','0900000001',v_hash,'USER',0),
            ('Khách thử 2','buyer2@example.test','0900000002',v_hash,'USER',0),
            ('Quản trị thử','admin@example.test','0900000003',v_hash,'ADMIN',0);
        INSERT INTO Places(Name,Address) VALUES('Lululola Demo','Đà Lạt, Việt Nam');
        SET v_place=LAST_INSERT_ID();
        INSERT INTO SeatMaps(PlaceId,Name,Width,Height) VALUES(v_place,'Demo Map',800,500);
        SET v_map=LAST_INSERT_ID();
        INSERT INTO Areas(SeatMapId,Name,Color) VALUES(v_map,'Front','#F59E0B');
        SET v_front=LAST_INSERT_ID();
        INSERT INTO Areas(SeatMapId,Name,Color) VALUES(v_map,'Back','#3B82F6');
        SET v_back=LAST_INSERT_ID();
        INSERT INTO Seats(SeatMapId,AreaId,Name,X,Y) VALUES
            (v_map,v_front,'A1',150,150),(v_map,v_front,'A2',250,150),
            (v_map,v_front,'A3',350,150),(v_map,v_front,'A4',450,150),
            (v_map,v_back,'B1',150,300),(v_map,v_back,'B2',250,300),
            (v_map,v_back,'B3',350,300),(v_map,v_back,'B4',450,300);
        INSERT INTO Shows(Name,Info) VALUES('Lululola Demo Show','Suất diễn mẫu để kiểm tra đặt ghế.');
        SET v_show=LAST_INSERT_ID();
        SET v_now=UTC_TIMESTAMP(3);
        INSERT INTO ShowTimes(ShowId,SeatMapId,StartAt,EndAt)
        VALUES(v_show,v_map,DATE_ADD(v_now,INTERVAL 7 DAY),DATE_ADD(DATE_ADD(v_now,INTERVAL 7 DAY),INTERVAL 2 HOUR));
        SET v_time=LAST_INSERT_ID();
        INSERT INTO ShowTimes(ShowId,SeatMapId,StartAt,EndAt)
        VALUES(v_show,v_map,DATE_ADD(v_now,INTERVAL 1 HOUR),DATE_ADD(v_now,INTERVAL 3 HOUR));
        SET v_soon=LAST_INSERT_ID();
        INSERT INTO SeatPrices(ShowTimeId,AreaId,SeatMapId,Price) VALUES
            (v_time,v_front,v_map,500000),(v_time,v_back,v_map,300000),
            (v_soon,v_front,v_map,450000),(v_soon,v_back,v_map,250000);
        INSERT INTO ShowSeats(ShowTimeId,SeatId,SeatMapId,AreaId)
        SELECT t.Id,s.Id,s.SeatMapId,s.AreaId FROM ShowTimes t
        JOIN Seats s ON s.SeatMapId=t.SeatMapId WHERE t.Id IN(v_time,v_soon);
        COMMIT;
        SET v_started = FALSE;
        DO RELEASE_LOCK(v_lock_name);
END$$

DELIMITER ;

-- Roles are for trusted server connections. No login is created or given a role.
CREATE ROLE IF NOT EXISTS 'ShopApp', 'ShopAdmin', 'MailJob', 'HoldJob';
GRANT EXECUTE ON PROCEDURE Lululola.NewOrder TO 'ShopApp';
GRANT EXECUTE ON PROCEDURE Lululola.SendPayment TO 'ShopApp';
GRANT EXECUTE ON PROCEDURE Lululola.VoidOrder TO 'ShopApp';
GRANT EXECUTE ON PROCEDURE Lululola.CheckPayment TO 'ShopAdmin';
GRANT EXECUTE ON PROCEDURE Lululola.SetSeatBlock TO 'ShopAdmin';
GRANT EXECUTE ON PROCEDURE Lululola.SetMail TO 'MailJob';
GRANT EXECUTE ON PROCEDURE Lululola.ExpireOrders TO 'HoldJob';

-- Extra: run this once to add demo rows. Demo users are disabled.
-- CALL SeedDemo();

-- Extra: pick real IDs before running any call below.
-- CALL NewOrder(1,1,'Nguyen An','0901234567','an@example.test',1,2,NULL,NULL,NULL,NULL,@OrderId);
-- SELECT @OrderId;
-- CALL SendPayment(1,@OrderId);
-- CALL CheckPayment(3,@OrderId,1,'Demo check');
-- CALL SetMail(@OrderId,1,NULL);
-- CALL ExpireOrders();

-- Extra: the admin review list. The due time is a target, not a seat release time.
-- SELECT o.Id,o.BuyerName,o.Phone,o.Email,o.Total,p.SentAt,
--        DATE_ADD(p.SentAt,INTERVAL 24 HOUR) AS ReviewDueAt
-- FROM Orders o JOIN Payments p ON p.OrderId=o.Id
-- WHERE o.State='REVIEW' AND p.State='WAIT' ORDER BY p.SentAt;

-- Extra: the mail job list. Only paid orders may have receipt emails.
-- SELECT Id,Email,BuyerName,Total,PaidAt,MailState,MailNote
-- FROM Orders WHERE State='PAID' AND MailState IN('WAIT','FAIL') ORDER BY PaidAt;

SELECT COUNT(*) AS TableCount FROM information_schema.tables
WHERE table_schema=DATABASE() AND table_type='BASE TABLE';

