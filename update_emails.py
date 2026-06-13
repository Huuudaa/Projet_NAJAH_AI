import sys
sys.path.insert(0, 'backend')
from db import qexec, qall

print('Mise a jour des emails en @uca.ac.ma...')

users = qall("SELECT user_id, email FROM users")
for u in users:
    email = u['email']
    new_email = email
    if '@ens.uca.ac.ma' in email:
        new_email = email.replace('@ens.uca.ac.ma', '@uca.ac.ma')
    elif '@etu.uca.ac.ma' in email:
        new_email = email.replace('@etu.uca.ac.ma', '@uca.ac.ma')
    elif '@etu.uca.ma' in email:
        new_email = email.replace('@etu.uca.ma', '@uca.ac.ma')
    elif '@uca.ma' in email:
        new_email = email.replace('@uca.ma', '@uca.ac.ma')

    if new_email != email:
        print(f"Updating: {email} -> {new_email}")
        qexec("UPDATE users SET email = %s WHERE user_id = %s", (new_email, u['user_id']))

print('Mise a jour terminee avec succes.')
