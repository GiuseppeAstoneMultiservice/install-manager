
{page === 'finances' && isAdmin && (() => {
  // Ricava il mese locale dalla data di registrazione del contratto.
  const getCreationMonth = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };

  const monthContracts = contracts.filter(
    contract => getCreationMonth(contract.created_at) === financeMonth
  );

  const monthContractIds = new Set(monthContracts.map(c => c.id));

  const monthCompensations = contractCompensations.filter(
    item => monthContractIds.has(item.contract_id)
  );

  const totalCompensation = monthCompensations.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  );

  const compensatedContracts = monthCompensations.length;

  const providerGroups = [
    ...providers.map(provider => ({
      id: provider.id,
      name: provider.name,
      items: monthContracts.filter(
        contract => contract.provider_id === provider.id
      )
    })),
    {
      id: 'unassigned',
      name: 'Provider non assegnato',
      items: monthContracts.filter(contract => !contract.provider_id)
    }
  ].filter(group => group.items.length > 0);

  const monthLabel = new Date(
    `${financeMonth}-01T12:00:00`
  ).toLocaleDateString('it-IT', {
    month: 'long',
    year: 'numeric'
  });

  return (
    <div>
      <section style={{
        background: '#f1f5f9',
        border: '1px solid #cbd5e1',
        borderRadius: 14,
        padding: 18,
        marginBottom: 18
      }}>
        <label style={labelStyle}>Seleziona mese</label>
        <input
          type="month"
          value={financeMonth}
          onChange={e => setFinanceMonth(e.target.value)}
          style={inputStyle}
        />
        <p style={{
          marginBottom: 0,
          color: '#64748b',
          fontSize: 13
        }}>
          I compensi vengono conteggiati in base alla data di inserimento del contratto.
        </p>
      </section>

      <section style={{
        background: '#ecfdf5',
        border: '1px solid #a7f3d0',
        borderRadius: 14,
        padding: 20,
        marginBottom: 20
      }}>
        <div style={{
          color: '#047857',
          fontWeight: 700,
          fontSize: 13
        }}>
          COMPENSI MATURATI · {monthLabel.toUpperCase()}
        </div>

        <div style={{
          fontSize: 30,
          fontWeight: 800,
          color: '#065f46',
          marginTop: 8
        }}>
          {formatMoney(totalCompensation)}
        </div>

        <div style={{
          display: 'flex',
          gap: 20,
          flexWrap: 'wrap',
          marginTop: 14,
          color: '#334155',
          fontSize: 14
        }}>
          <span>
            <strong>{monthContracts.length}</strong> contratti inseriti
          </span>
          <span>
            <strong>{compensatedContracts}</strong> con compenso
          </span>
        </div>
      </section>

      <h3 style={{ marginBottom: 14 }}>
        Compensi per provider
      </h3>

      {providerGroups.length === 0 ? (
        <div className="empty">
          <Wallet size={42} />
          <h3>Nessun contratto in questo mese</h3>
          <p>Non risultano contratti inseriti nel mese selezionato.</p>
        </div>
      ) : (
        providerGroups.map(group => {
          const groupTotal = group.items.reduce((total, contract) => {
            const compensation = contractCompensations.find(
              item => item.contract_id === contract.id
            );

            return total + Number(compensation?.amount || 0);
          }, 0);

          const groupCompensated = group.items.filter(contract =>
            contractCompensations.some(
              item => item.contract_id === contract.id
            )
          ).length;

          const isOpen = openFinanceProvider === group.id;

          return (
            <section key={group.id} style={{ marginBottom: 14 }}>
              <button
                type="button"
                onClick={() =>
                  setOpenFinanceProvider(isOpen ? null : group.id)
                }
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 16,
                  border: '1px solid #cbd5e1',
                  borderRadius: 12,
                  background: isOpen ? '#ecfdf5' : 'white',
                  cursor: 'pointer',
                  textAlign: 'left',
                  color: '#1e293b'
                }}
              >
                <span>
                  <strong style={{ fontSize: 16 }}>
                    {group.name}
                  </strong>
                  <span style={{
                    display: 'block',
                    fontSize: 12,
                    color: '#64748b',
                    marginTop: 5
                  }}>
                    {group.items.length} contratti · {groupCompensated} con compenso
                  </span>
                </span>

                <span style={{ textAlign: 'right' }}>
                  <strong style={{
                    display: 'block',
                    fontSize: 17,
                    color: '#059669'
                  }}>
                    {formatMoney(groupTotal)}
                  </strong>
                  {isOpen
                    ? <ChevronDown size={20} />
                    : <ChevronRight size={20} />
                  }
                </span>
              </button>

              {isOpen && (
                <div style={{ paddingTop: 8 }}>
                  {group.items.map(contract => {
                    const compensation = contractCompensations.find(
                      item => item.contract_id === contract.id
                    );

                    return (
                      <div
                        key={contract.id}
                        className="installation-card"
                      >
                        <strong>
                          {contract.first_name} {contract.last_name}
                        </strong>
                        <p>
                          <FileText size={15} />
                          Tipo: {contract.contract_type}
                        </p>
                        <p>
                          <CalendarClock size={15} />
                          Inserito il:{' '}
                          {contract.created_at
                            ? new Date(contract.created_at).toLocaleDateString('it-IT')
                            : 'Non disponibile'}
                        </p>
                        <p>
                          <Wallet size={15} />
                          Compenso:{' '}
                          <strong style={{ color: '#059669' }}>
                            {compensation
                              ? formatMoney(compensation.amount)
                              : 'Non configurato'}
                          </strong>
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
})()}
