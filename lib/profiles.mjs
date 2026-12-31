export async function saveInitials(db,user,value){
  if(typeof value!=='string'||!/^\p{L}[\p{L}\p{N} .-]{0,11}$/u.test(value.trim())){
    const error=new Error('Enter 1–12 characters using letters, numbers, spaces, dots, or hyphens.');error.status=400;throw error;
  }
  const initials=value.trim();
  await db.batch([
    db.prepare('INSERT INTO user_profiles(user_id,initials) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET initials=excluded.initials').bind(user.userId,initials),
    db.prepare('UPDATE lab_members SET display_name=? WHERE user_id=?').bind(initials,user.userId),
  ]);
  return {initials};
}
