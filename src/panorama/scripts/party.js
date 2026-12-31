'use strict';

                                               
	            
		     
		  
		          
		    
		           
			    
				      
				        
				     
				   
				      
				     
				       
				         
				    
				     
			    
			    
	           
	          
	        
  


                                                     
                                                       
                                                     
var PartyMenu = ( function()
{
	var m_eventRebuildPartyList;

	var m_prevMembersInParty = -1;
	var m_bQuickplaySearching = false;
	var m_bQuickplayStatsAvailable = false;
	var m_quickplayPlayersOnline = 0;
	var m_quickplayServersOnline = 0;

	var _Init = function()
	{
		_RefreshPartyMembers();
		_AddOnActivateLeaveBtn();
		_ShowMatchmakingStatusTooltipEvent();
	};

	var _RefreshPartyMembers = function()
	{
		if ( !_IsSessionActive() )
		{
			return;
		}

		var lobbySettings = LobbyAPI.GetSessionSettings().game;
		if ( !lobbySettings )
		{
			return;
		}


		var elPartyMembersList = $( '#PartyList' ).FindChildInLayoutFile( 'PartyMembers' );
		var numPlayersActuallyInParty = PartyListAPI.GetCount();

		if ( numPlayersActuallyInParty > m_prevMembersInParty )
		{
			$.DispatchEvent( 'PlaySoundEffect', 'PanoramaUI.Lobby.Joined', 'PartyList' );
		}
		else if ( numPlayersActuallyInParty < m_prevMembersInParty )
		{
			$.DispatchEvent( 'PlaySoundEffect', 'PanoramaUI.Lobby.Left', 'PartyList' );
		}

		m_prevMembersInParty = numPlayersActuallyInParty;


		                                                                                    
		var bIsSearching = _IsSearching();
		if ( numPlayersActuallyInParty >= PartyListAPI.GetPartySessionUiThreshold() || bIsSearching )
		{
			elPartyMembersList.RemoveAndDeleteChildren();
			_UpdateMembersList( lobbySettings, numPlayersActuallyInParty );
		}
		else
		{
			$( '#PartyList' ).AddClass( 'hidden' );
			elPartyMembersList.RemoveAndDeleteChildren();
			friendsList.HideLocalPlayer( false );
		}

		                                                               
		                                                                                                                               
		$( '#PartyList' ).GetParent().SetHasClass( 'friendslist-party-searching', bIsSearching && ( numPlayersActuallyInParty <= 1 ) );

		_UpdateLeaveBtn( numPlayersActuallyInParty );
	};

	var _IsSessionActive = function()
	{
		if ( !LobbyAPI.IsSessionActive() )
		{
			$( '#PartyList' ).AddClass( 'hidden' );
			$( '#PartyList' ).GetParent().SetHasClass( 'friendslist-party-searching', false );
			friendsList.HideLocalPlayer( false );
			return false;
		}

		return true;
	};

	var _UpdateMembersList = function( lobbySettings, numPlayersActuallyInParty )
	{
		                                                                  
		                                                                                          
		var maxAllowedInLobby = 10;
		var numPlayersPossibleInMode = SessionUtil.GetMaxLobbySlotsForGameMode( lobbySettings.mode );

		$( '#PartyList' ).RemoveClass( 'hidden' );

		friendsList.HideLocalPlayer( true );

		for ( var i = 0; i < maxAllowedInLobby; i++ )
		{
			var xuid = i < numPlayersActuallyInParty ? PartyListAPI.GetXuidByIndex( i ) : 0;
		
			var isOverPossible = ( numPlayersActuallyInParty > numPlayersPossibleInMode ) ? true : false;
			var elPartyMemberCurrent = null;

			if ( i < numPlayersActuallyInParty )
			{
				elPartyMemberCurrent = _MakeNewPartyMemberTile( "PartyMember" + i, xuid );
				_SetPartyMemberName( elPartyMemberCurrent, xuid );
				_UpdateAvatar( elPartyMemberCurrent, xuid )
				_TintForOverPlayerCountForMode( elPartyMemberCurrent, isOverPossible );
			}
		}

		_SetLobbyTitle( numPlayersPossibleInMode, numPlayersActuallyInParty );
	};

	var _MakeNewPartyMemberTile = function( panelIdToLoad, xuid )
	{
		var elParent = $.GetContextPanel().FindChildInLayoutFile( 'PartyMembers' );
		var elPartyMember = $.CreatePanel( "Panel", elParent, panelIdToLoad );
		elPartyMember.BLoadLayoutSnippet( 'PartyMember' );
		elPartyMember.Data().xuid = xuid; 
		var memberBtn = elPartyMember.FindChildInLayoutFile( 'PartyMemberBtn');

		var elAvatar =  $.CreatePanel( "Panel", memberBtn, xuid );
		_SetAttributeStringsOnAvatarPanel( elAvatar, xuid );
		elAvatar.BLoadLayout( 'file://{resources}/layout/avatar.xml', false, false );
		elAvatar.BLoadLayoutSnippet( "AvatarParty" );
		elAvatar.enabled = false;

		memberBtn.MoveChildBefore( elAvatar,memberBtn.GetChild( 0 ) );

		if ( xuid !== 0 && xuid )
			_AddOpenPlayerCardAction( memberBtn, xuid );
		else
			_ClearExisitingOnActivateEvent( memberBtn );

		return elPartyMember;
	};

	var _UpdateAvatar = function( elPartyMember, xuid )
	{
		var elAvatar = elPartyMember.FindChildInLayoutFile( xuid );
		Avatar.Init( elAvatar, xuid, 'playercard' );
	};

	var _SetPartyMemberName = function( elPartyMember, xuid )
	{
		var elName = elPartyMember.FindChildInLayoutFile( 'JsFriendName' );
		elName.text = FriendsListAPI.GetFriendName( xuid );
	};

	var _TintForOverPlayerCountForMode = function ( elPartyMember, isOverCount )
	{
		elPartyMember.SetHasClass( 'friendtile--warning', isOverCount );
	}

	var _SetLobbyTitle = function (  numPlayersPossibleInMode, numPlayersActuallyInParty )
	{
		var elPanel = $( '#PartyList' ).FindChildInLayoutFile( 'PartyListHeader' );
		var isSoloSearch = ( numPlayersActuallyInParty === 1 );

		_UpdateSearchCancelButtons();

		var elCount = elPanel.FindChildInLayoutFile( 'PartyTitleAlertText' );
		elCount.text = numPlayersActuallyInParty +'/' +numPlayersPossibleInMode;

		                                                                         
		                                                          
	}

	var _UpdateSearchCancelButtons = function()
	{
		var elHeader = $( '#PartyList' ).FindChildInLayoutFile( 'PartyListHeader' );
		var isHost = LobbyAPI.BIsHost();
		var isSearching = _IsSearching();

		elHeader.FindChildInLayoutFile( 'PartyCancelBtn' ).visible = isHost && isSearching && !m_bQuickplaySearching;
		elHeader.FindChildInLayoutFile( 'QuickplayCancelBtn' ).SetHasClass( 'hidden', !m_bQuickplaySearching );
	};

	var _SetAttributeStringsOnAvatarPanel = function( elAvatar, xuid )
	{
		elAvatar.SetAttributeString( 'xuid', xuid );
		elAvatar.SetAttributeString( 'showleader', _ShowLobbyLeaderIcon( xuid ) );
	};

	var _ShowLobbyLeaderIcon = function( xuid )
	{
		return LobbyAPI.GetHostSteamID() === xuid ? 'show' : '';
	};

	var _AddOpenPlayerCardAction = function( elPartyMember, xuid )
	{
		var openCard = function( xuid )
		{
			                                                                                             
			$.DispatchEvent( 'SidebarContextMenuActive', true );

			if ( xuid !== 0 )
			{
				var contextMenuPanel = UiToolkitAPI.ShowCustomLayoutContextMenuParametersDismissEvent(
					'',
					'',
					'file://{resources}/layout/context_menus/context_menu_playercard.xml',
					'xuid=' + xuid,
					function()
					{
						$.DispatchEvent( 'SidebarContextMenuActive', false );
					}
				);
				contextMenuPanel.AddClass( "ContextMenu_NoArrow" );
			}
		};

		elPartyMember.SetPanelEvent( "onactivate", openCard.bind( undefined, xuid ) );
		elPartyMember.SetPanelEvent( "oncontextmenu", openCard.bind( undefined, xuid ) );
	};

	var _ClearExisitingOnActivateEvent = function( elPartyMember )
	{
		elPartyMember.SetPanelEvent( "onactivate", function()
		{

		} );

		var OnMouseOver = function( elPartyMember )
		{
			UiToolkitAPI.ShowTextTooltip( elPartyMember.id, '#tooltip_invite_to_lobby' );
		};

		elPartyMember.SetPanelEvent( "onmouseover", OnMouseOver.bind( undefined, elPartyMember ) );

		elPartyMember.SetPanelEvent( "onmouseout", function()
		{
			UiToolkitAPI.HideTextTooltip();
		} );
	};

	var _SessionUpdate = function( updateType )
	{
		                                                                                                      
		if ( LobbyAPI.IsSessionActive() )
		{
			if ( m_eventRebuildPartyList == undefined )
			{
				m_eventRebuildPartyList = $.RegisterForUnhandledEvent( "PanoramaComponent_PartyList_RebuildPartyList", PartyMenu.RefreshPartyMembers );
			}
		}
		else
		{
			if ( m_eventRebuildPartyList )
			{
				$.UnregisterForUnhandledEvent( "PanoramaComponent_PartyList_RebuildPartyList", m_eventRebuildPartyList );
				m_eventRebuildPartyList = undefined;
			}
		}

		_RefreshPartyMembers();
		_TintBgForSearch();
	};

	var _OnQuickplaySearchState = function( isSearching )
	{
		m_bQuickplaySearching = isSearching;
		if ( isSearching )
		{
			m_bQuickplayStatsAvailable = false;
			m_quickplayPlayersOnline = 0;
			m_quickplayServersOnline = 0;
		}
		_UpdateSearchCancelButtons();
		var elPartyList = $( '#PartyList' );

		if ( !LobbyAPI.IsSessionActive() )
		{
			elPartyList.SetHasClass( 'hidden', !isSearching );
			elPartyList.FindChildInLayoutFile( 'PartyListHeader' ).visible = !isSearching;
			elPartyList.GetParent().SetHasClass( 'friendslist-party-searching', isSearching );
			_TintBgForSearch();
			friendsList.HideLocalPlayer( false );
			return;
		}

		elPartyList.RemoveClass( 'hidden' );
		elPartyList.FindChildInLayoutFile( 'PartyListHeader' ).visible = true;
		_RefreshPartyMembers();
		_TintBgForSearch();
	};

	var _OnQuickplayStatistics = function( playersOnline, serversOnline )
	{
		m_bQuickplayStatsAvailable = true;
		m_quickplayPlayersOnline = playersOnline;
		m_quickplayServersOnline = serversOnline;
	};

	var _TintBgForSearch = function()
	{	
		var serverWarning = NewsAPI.GetCurrentActiveAlertForUser();
		var isWarning = serverWarning !== '' && serverWarning !== undefined ? true : false;

		$.GetContextPanel().FindChildInLayoutFile( 'MatchStatusBackground' ).SetHasClass( 'party-list__bg--warning', ( isWarning && _IsSeaching() ) );
		$.GetContextPanel().FindChildInLayoutFile( 'MatchStatusBackground' ).SetHasClass( 'party-list__bg--searching', _IsSeaching() );
	};

	var _IsSeaching = function()
	{
		var StatusString = _GetSearchStatus();
		return m_bQuickplaySearching || ( StatusString !== '' && StatusString !== null );
	};

	var _PlayerActivityVoice = function( xuid )
	{
		var elPartyMembersList = $( '#PartyList' ).FindChildInLayoutFile( 'PartyMembers' );

		elPartyMembersList.Children().forEach(element => {
			if ( element.Data().xuid === xuid )
			{
				var elAvatar = element.FindChildInLayoutFile( xuid );
				if ( elAvatar )
				{
					Avatar.UpdateTalkingState( elAvatar, xuid );
				}
			}
		});
	};

	                                                                                                    
	var _UpdateLeaveBtn = function ( numPlayersActuallyInParty )
	{
		var elLeaveBtn = $( '#PartyList' ).FindChildInLayoutFile( 'PartyLeaveBtn' );
		elLeaveBtn.visible = ( !GameStateAPI.IsLocalPlayerPlayingMatch() && LobbyAPI.IsSessionActive() );
	};

	var _AddOnActivateLeaveBtn= function ()
	{
		var elLeaveBtn = $( '#PartyList' ).FindChildInLayoutFile( 'PartyLeaveBtn' );
		elLeaveBtn.SetPanelEvent( 'onactivate', function(){ LobbyAPI.CloseSession(); } );
	};
	
	                                                                                                    
	                          
	                                                                                                    
	var _GetSearchStatus = function()
	{
		return LobbyAPI.GetMatchmakingStatusString();
	};

	var _IsSearching = function()
	{
		var StatusString = _GetSearchStatus();
		return m_bQuickplaySearching || ( StatusString !== '' && StatusString !== null );
	};

	                                                                                                    

	var _ShowMatchmakingStatusTooltipEvent = function()
	{
		var btnSettings = $.GetContextPanel().FindChildInLayoutFile( 'MatchStatusInfo' );
		btnSettings.SetPanelEvent( 'onmouseover', function()
		{
			UiToolkitAPI.ShowCustomLayoutParametersTooltip( 'MatchStatusInfo',
				'LobbySettingsTooltip',
				'file://{resources}/layout/tooltips/tooltip_lobby_settings.xml',
				'xuid=&quickplay=' + ( m_bQuickplaySearching ? '1' : '0' ) +
				'&quickplay_stats=' + ( m_bQuickplayStatsAvailable ? '1' : '0' ) +
				'&quickplay_playersonline=' + m_quickplayPlayersOnline +
				'&quickplay_serversonline=' + m_quickplayServersOnline
			);
		} );

		btnSettings.SetPanelEvent( 'onmouseout', function() { UiToolkitAPI.HideCustomLayoutTooltip('LobbySettingsTooltip'); } );
	};

	var _ShowMatchAcceptPopUp = function( map )
	{
		var popup = UiToolkitAPI.ShowGlobalCustomLayoutPopupParameters( '', 'file://{resources}/layout/popups/popup_accept_match.xml', 'map_and_isreconnect=' + map + ',false' );
		$.DispatchEvent( "ShowAcceptPopup", popup );
	};

	return {
		Init	: _Init,
		SessionUpdate	: _SessionUpdate,
		OnQuickplaySearchState: _OnQuickplaySearchState,
		OnQuickplayStatistics: _OnQuickplayStatistics,
		RefreshPartyMembers	:_RefreshPartyMembers,
		PlayerActivityVoice: _PlayerActivityVoice,
		ShowMatchAcceptPopUp: _ShowMatchAcceptPopUp
	};
} )();




                                                                                                    
                                           
                                                                                                    
(function()
{
	PartyMenu.Init();
	$.RegisterForUnhandledEvent( "PanoramaComponent_Lobby_MatchmakingSessionUpdate", PartyMenu.SessionUpdate );
	$.RegisterForUnhandledEvent( "PanoramaComponent_Lobby_PlayerUpdated", PartyMenu.SessionUpdate );
	$.RegisterForUnhandledEvent( 'PlayMenu_QuickplaySearchState', PartyMenu.OnQuickplaySearchState );
	$.RegisterForUnhandledEvent( 'PlayMenu_QuickplayStatistics', PartyMenu.OnQuickplayStatistics );
	$.RegisterForUnhandledEvent( "PanoramaComponent_PartyList_PlayerActivityVoice", PartyMenu.PlayerActivityVoice );
	$.RegisterForUnhandledEvent( "ServerReserved", PartyMenu.ShowMatchAcceptPopUp );

})();
