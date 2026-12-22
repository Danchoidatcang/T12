const bcrypt = require('bcrypt');

class User {
  constructor({ id = null, fullName, email, passwordHash, status = 'GUEST', studentId = null, joinedAt = null, createdAt = null }) {
    this.id = id;
    this.fullName = fullName;
    this.email = email;
    this.passwordHash = passwordHash;
    this.status = status;
    this.studentId = studentId;
    this.joinedAt = joinedAt;
    this.createdAt = createdAt;
  }
  checkPassword(rawPassword) { return bcrypt.compare(rawPassword, this.passwordHash); }
  isMember() { return this.status === 'MEMBER'; }
  isClubAdmin() { return this.status === 'CLUB_ADMIN'; }
  becomeMember(studentId, joinDate) {
    this.status = 'MEMBER';
    this.studentId = studentId;
    this.joinedAt = joinDate;
  }
}
module.exports = User;
