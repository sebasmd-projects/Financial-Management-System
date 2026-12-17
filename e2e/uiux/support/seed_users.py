"""Siembra determinista y SINTÉTICA de las cuentas de la suite UI/UX del FMS. Idempotente.

Se ejecuta con ``manage.py shell`` dentro del backend del CV (ver ``run-uiux.sh``). Se NIEGA a tocar una base cuyo nombre no
lleve «e2e». Las cuentas son de ``example.test`` y el secreto TOTP es un valor de prueba FIJO (base32), público a propósito:
no protege nada fuera de esta base local.

  vacio@example.test    FMS ACTIVO y SIN datos   -> combinaciones de campos vacíos (nunca guarda nada)
  crea@example.test     FMS ACTIVO y SIN datos   -> crea 3+ de cada cosa, edita, borra, restaura
  demo@example.test     FMS ACTIVO; sus datos los pone ``support/seed-data.ts`` por la API  -> @smoke con datos
  nuevo@example.test    FMS SIN ACTIVAR           -> el flujo de activación (consentimiento + 2FA)
"""

from allauth.account.models import EmailAddress
from allauth.mfa.models import Authenticator
from allauth.mfa.totp.internal.auth import TOTP
from django.contrib.auth import get_user_model
from django.db import connection

name = connection.settings_dict["NAME"]
if "e2e" not in name.lower():
    raise SystemExit(f"Base «{name}»: la siembra de la suite UI/UX solo toca bases cuyo nombre lleve «e2e».")

PASSWORD = "Uiux-Test-Passw0rd!2026"
TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"  # base32 fijo de PRUEBA
ACCOUNTS = [("vacio", True), ("crea", True), ("demo", True), ("nuevo", False)]

from apps.finance_core import services  # noqa: E402
from apps.legal.selectors import current_version  # noqa: E402

User = get_user_model()
for slug, activate in ACCOUNTS:
    email = f"{slug}@example.test"
    user = User.objects.filter(username=slug).first() or User.objects.create_user(slug, email, PASSWORD)
    user.email = email
    user.set_password(PASSWORD)
    user.save()
    EmailAddress.objects.update_or_create(user=user, email=email, defaults={"verified": True, "primary": True})
    Authenticator.objects.filter(user=user, type=Authenticator.Type.TOTP).delete()
    TOTP.activate(user, TOTP_SECRET)
    if activate:
        services.activate(user, version=current_version())
    print(f"seed: {email} activate={activate}")

# Dominios de firma INVENTADOS (example.test) para las instituciones con analizador: sin ellos el asistente «Conectar un banco»
# no ofrece ningún banco. Dato global y sintético; el servidor de correo real no interviene.
import datetime  # noqa: E402

from apps.finance_ledger.models import Institution  # noqa: E402
from domain.finance.sync import parsers  # noqa: E402
from apps.finance_sync.models import SyncSenderDomain  # noqa: E402

for inst in Institution.objects.filter(code__in=parsers.institutions(), active=True):
    SyncSenderDomain.objects.get_or_create(institution=inst, domain=f"{inst.code}.alertas.example.test", valid_from=datetime.date(2020, 1, 1), defaults={"source": "uiux-seed"})
print("seed: ok")
